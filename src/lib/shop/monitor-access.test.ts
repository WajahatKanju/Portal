// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { checkMonitorAccess } from './monitor-access';

const mfa = { tenantId: 't-1', assurance: 'mfa' };
const password = { tenantId: 't-1', assurance: 'password' };
const scopeBody = { ok: true, data: { tenant: 't-1', shop: 's-1', stream: 'monitor' } };
const reply = (status: number, body: unknown = {}) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('checkMonitorAccess', () => {
	it('returns the scope and forwards the cookie', async () => {
		const fetchFn = reply(200, scopeBody);
		const out = await checkMonitorAccess('s-1', mfa, 'iam=1', 'http://edge/', fetchFn);
		expect(out).toEqual({ state: 'ok', scope: { tenant: 't-1', shop: 's-1', stream: 'monitor' } });
		const [url, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(url).toBe('http://edge/v1/sync/monitor/scope?shop=s-1');
		expect(init?.headers).toMatchObject({ Cookie: 'iam=1' });
		expect(init?.signal).toBeInstanceOf(AbortSignal);
	});
	it('escapes the shop id', async () => {
		const fetchFn = reply(403);
		await checkMonitorAccess('a b&c', mfa, 'c', 'http://edge', fetchFn);
		expect(vi.mocked(fetchFn).mock.calls[0][0]).toBe('http://edge/v1/sync/monitor/scope?shop=a%20b%26c');
	});
	it('does not call anyone for a signed-out visitor', async () => {
		const fetchFn = reply(200, scopeBody);
		expect(await checkMonitorAccess('s-1', null, '', 'http://edge', fetchFn)).toEqual({ state: 'signed_out' });
		expect(fetchFn).not.toHaveBeenCalled();
	});
	it('explains a refusal for a password-only session as needing the authenticator', async () => {
		expect(await checkMonitorAccess('s-1', password, 'c', 'http://edge', reply(403))).toEqual({ state: 'needs_mfa' });
	});
	it('reports any other refusal as denied', async () => {
		expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', reply(403))).toEqual({ state: 'denied' });
	});
	it('maps 401 to signed out', async () => {
		expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', reply(401))).toEqual({ state: 'signed_out' });
	});
	it('is unavailable on server errors, network errors and timeouts', async () => {
		const down = vi.fn(async () => { throw new TypeError('refused'); }) as unknown as typeof fetch;
		const slow = vi.fn(async () => { throw new DOMException('timed out', 'TimeoutError'); }) as unknown as typeof fetch;
		for (const fetchFn of [reply(503), reply(500), down, slow]) {
			expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', fetchFn)).toMatchObject({ state: 'unavailable' });
		}
	});
	it('is unavailable when the reply is not the scope shape', async () => {
		for (const body of [{}, { data: { tenant: 't-1' } }, { data: { tenant: 1, shop: 's-1', stream: 'monitor' } }]) {
			expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', reply(200, body))).toMatchObject({ state: 'unavailable' });
		}
	});
	it('refuses a scope that names another tenant or another shop', async () => {
		const other = { data: { tenant: 'other', shop: 's-1', stream: 'monitor' } };
		expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', reply(200, other))).toEqual({ state: 'denied' });
		const wrongShop = { data: { tenant: 't-1', shop: 's-2', stream: 'monitor' } };
		expect(await checkMonitorAccess('s-1', mfa, 'c', 'http://edge', reply(200, wrongShop))).toEqual({ state: 'denied' });
	});
});
