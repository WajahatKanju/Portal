import { describe, expect, it, vi } from 'vitest';
import { createIamClient } from './client';

const json = (status: number, body: unknown = {}) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function client(respond: (url: string, init?: RequestInit) => Response | Promise<Response>, extra = {}) {
	const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => respond(String(input), init));
	return { fetchFn, iam: createIamClient({ fetchFn: fetchFn as unknown as typeof fetch, ...extra }) };
}

describe('tenantByPhone', () => {
	it('resolves the tenant and url-encodes the number', async () => {
		const { iam, fetchFn } = client(() => json(200, { tenant_id: 't-1', phone: '+923001234567' }));
		const out = await iam.tenantByPhone('+923001234567');
		expect(out).toEqual({ ok: true, value: { tenantId: 't-1' } });
		expect(fetchFn.mock.calls[0][0]).toBe('/pos/v1/tenant-by-phone?phone=%2B923001234567');
	});
	it.each([
		[404, 'no_account'],
		[429, 'rate_limited'],
		[400, 'invalid_request'],
		[503, 'unavailable']
	])('maps %i to %s', async (status, code) => {
		const { iam } = client(() => json(status, { error: 'x' }));
		const out = await iam.tenantByPhone('+923001234567');
		expect(out.ok).toBe(false);
		if (!out.ok) expect(out.failure.code).toBe(code);
	});
	it('treats a network failure as unavailable', async () => {
		const { iam } = client(() => {
			throw new TypeError('offline');
		});
		const out = await iam.tenantByPhone('+923001234567');
		expect(out.ok === false && out.failure.code).toBe('unavailable');
	});
	it('treats a 200 without a tenant as unavailable', async () => {
		const { iam } = client(() => json(200, {}));
		const out = await iam.tenantByPhone('+923001234567');
		expect(out.ok === false && out.failure.code).toBe('unavailable');
	});
});

describe('signIn remember', () => {
	const base = { tenantId: 't-1', phone: '+923001234567', password: 'pw' };
	it('sends nothing extra by default, because IAM rejects fields it does not know', async () => {
		const { iam, fetchFn } = client(() => json(200, { assurance: 'password' }));
		await iam.signIn(base);
		expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).not.toHaveProperty('remember');
	});
	it('asks for a 24 hour session only when ticked', async () => {
		const { iam, fetchFn } = client(() => json(200, { assurance: 'password' }));
		await iam.signIn({ ...base, remember: true });
		expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toMatchObject({ remember: true });
	});
});

describe('signIn', () => {
	const input = { tenantId: 't-1', phone: '+923001234567', password: 'pw' };

	it('posts the snake_case body as JSON', async () => {
		const { iam, fetchFn } = client(() => json(200, { step_up_required: false, assurance: 'mfa' }));
		const out = await iam.signIn({ ...input, totpCode: '123456' });
		expect(out).toEqual({ ok: true, value: { stepUpRequired: false, assurance: 'mfa' } });
		const [url, init] = fetchFn.mock.calls[0];
		expect(url).toBe('/v1/sign-in');
		expect(init?.method).toBe('POST');
		expect((init?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
		expect(JSON.parse(String(init?.body))).toEqual({
			tenant_id: 't-1',
			phone: '+923001234567',
			password: 'pw',
			totp_code: '123456'
		});
	});
	it('omits totp_code when there is none', async () => {
		const { iam, fetchFn } = client(() => json(200, {}));
		await iam.signIn(input);
		expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).not.toHaveProperty('totp_code');
	});
	it('reports step-up', async () => {
		const { iam } = client(() => json(200, { step_up_required: true, assurance: 'password' }));
		const out = await iam.signIn(input);
		expect(out.ok && out.value.stepUpRequired).toBe(true);
	});
	it('asks for the authenticator code when IAM does', async () => {
		const { iam } = client(() => json(401, { error: 'authenticator_required' }));
		const out = await iam.signIn(input);
		expect(out.ok === false && out.failure.code).toBe('authenticator_required');
	});
	it('maps other 401s to invalid_credentials without hinting which part was wrong', async () => {
		const { iam } = client(() => json(401, { error: 'invalid_credentials' }));
		const out = await iam.signIn(input);
		expect(out.ok === false && out.failure.code).toBe('invalid_credentials');
	});
	it.each([
		[429, 'rate_limited'],
		[415, 'invalid_request'],
		[500, 'unavailable']
	])('maps %i to %s', async (status, code) => {
		const { iam } = client(() => json(status));
		const out = await iam.signIn(input);
		expect(out.ok === false && out.failure.code).toBe(code);
	});
});

describe('session', () => {
	it('returns the signed-in session', async () => {
		const { iam } = client(() => json(200, { tenant_id: 't-1', assurance: 'mfa', email_verification_required: true }));
		expect(await iam.session()).toEqual({
			ok: true,
			value: {
				tenantId: 't-1',
				assurance: 'mfa',
				emailVerificationRequired: true,
				accountRecoveryEnabled: false
			}
		});
	});
	it('returns null, not a failure, when signed out', async () => {
		const { iam } = client(() => json(401, { error: 'unauthorized' }));
		expect(await iam.session()).toEqual({ ok: true, value: null });
	});
	it('fails when IAM is down', async () => {
		const { iam } = client(() => json(502));
		const out = await iam.session();
		expect(out.ok === false && out.failure.code).toBe('unavailable');
	});
});

describe('logout', () => {
	it('succeeds on 200 and when the session was already gone', async () => {
		for (const status of [200, 204, 401]) {
			const { iam } = client(() => new Response(null, { status }));
			expect(await iam.logout()).toEqual({ ok: true, value: null });
		}
	});
	it('fails on a server error', async () => {
		const { iam } = client(() => json(500));
		const out = await iam.logout();
		expect(out.ok).toBe(false);
	});
});

describe('server-side options', () => {
	it('prefixes the edge url and forwards the cookie', async () => {
		const { iam, fetchFn } = client(() => json(200, { tenant_id: 't-1' }), {
			baseUrl: 'http://127.0.0.1:8082/',
			cookie: 'mock-iam-session=abc'
		});
		await iam.session();
		const [url, init] = fetchFn.mock.calls[0];
		expect(url).toBe('http://127.0.0.1:8082/v1/sessions/current');
		expect((init?.headers as Record<string, string>).Cookie).toBe('mock-iam-session=abc');
	});
});
