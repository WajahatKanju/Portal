// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { issueClaimCode } from './claim';

const reply = (status: number, body: unknown) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('issueClaimCode', () => {
	it('posts to the shop with the cookie and returns the code', async () => {
		const fetchFn = reply(201, { claim_code: 'CODE', expires_at: '2026-12-10T06:20:00Z' });
		const result = await issueClaimCode('s1', 'session=1', 'http://edge/', fetchFn);

		expect(result).toEqual({ ok: true, code: 'CODE', expiresAt: '2026-12-10T06:20:00Z' });
		const [url, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(url).toBe('http://edge/v1/shops/s1/installation-claim-codes');
		expect(init?.method).toBe('POST');
		expect(init?.headers).toMatchObject({ Cookie: 'session=1' });
	});

	it('passes on the Platform message and hints at MFA on 403', async () => {
		const result = await issueClaimCode('s1', 'c', 'http://edge', reply(403, { error: 'forbidden', message: 'forbidden' }));
		expect(result).toMatchObject({ ok: false, status: 403 });
		expect(!result.ok && result.message).toContain('authenticator');
	});

	it('rejects a success reply without a code', async () => {
		const result = await issueClaimCode('s1', 'c', 'http://edge', reply(201, {}));
		expect(result).toMatchObject({ ok: false, status: 502 });
	});
});

// step3: session expiry, timeout, and the timeout signal
describe('issueClaimCode failures', () => {
	it('asks the owner to sign in again when the session ended', async () => {
		const result = await issueClaimCode('s1', 'c', 'http://edge', reply(401, { error: 'unauthorized' }));
		expect(result).toMatchObject({ ok: false, status: 401 });
		expect(!result.ok && result.message).toContain('Sign in');
	});

	it('reports a timeout as 504, not as "unreachable"', async () => {
		const slow = vi.fn(async () => {
			throw new DOMException('timed out', 'TimeoutError');
		}) as unknown as typeof fetch;
		const result = await issueClaimCode('s1', 'c', 'http://edge', slow);
		expect(result).toMatchObject({ ok: false, status: 504 });
	});

	it('still reports an unreachable Platform as 503', async () => {
		const down = vi.fn(async () => {
			throw new TypeError('refused');
		}) as unknown as typeof fetch;
		expect(await issueClaimCode('s1', 'c', 'http://edge', down)).toMatchObject({ ok: false, status: 503 });
	});

	it('gives every request a timeout signal', async () => {
		const fetchFn = reply(201, { claim_code: 'CODE', expires_at: '2026-12-10T06:20:00Z' });
		await issueClaimCode('s1', 'c', 'http://edge', fetchFn);
		const [, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(init?.signal).toBeInstanceOf(AbortSignal);
	});
});
