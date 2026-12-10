import { describe, expect, it, vi } from 'vitest';
import { createPlatformClient } from './platform';

const json = (status: number, body: unknown = {}) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function client(respond: () => Response | Promise<Response>, extra = {}) {
	const fetchFn = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => respond());
	return { fetchFn, platform: createPlatformClient({ fetchFn: fetchFn as unknown as typeof fetch, ...extra }) };
}

describe('tenant', () => {
	it('parses the tenant and its shops', async () => {
		const { platform } = client(() =>
			json(200, {
				tenant_id: 't-1',
				display_name: 'Mock General Store',
				status: 'active',
				main_shop_id: 's-1',
				shops: [{ id: 's-1', name: 'Main', status: 'active', main: true }, { id: 's-2', name: 'Branch', status: 'active' }]
			})
		);
		const out = await platform.tenant('t-1');
		expect(out).toEqual({
			ok: true,
			value: {
				tenantId: 't-1',
				displayName: 'Mock General Store',
				status: 'active',
				mainShopId: 's-1',
				shops: [
					{ id: 's-1', name: 'Main', status: 'active', main: true },
					{ id: 's-2', name: 'Branch', status: 'active', main: false }
				]
			}
		});
	});

	it('forwards the cookie and escapes the id', async () => {
		const { platform, fetchFn } = client(() => json(200, {}), { baseUrl: 'http://edge/', cookie: 'c=1' });
		await platform.tenant('a/b');
		const [url, init] = fetchFn.mock.calls[0];
		expect(url).toBe('http://edge/v1/tenants/a%2Fb');
		expect((init?.headers as Record<string, string>).Cookie).toBe('c=1');
	});

	it.each([401, 403, 404])('returns null for %i instead of failing', async (status) => {
		const { platform } = client(() => json(status));
		expect(await platform.tenant('t-1')).toEqual({ ok: true, value: null });
	});

	it('fails on a server error, a network error and an unreadable body', async () => {
		for (const respond of [
			() => json(502),
			() => {
				throw new TypeError('offline');
			},
			() => new Response('not json', { status: 200 })
		]) {
			const { platform } = client(respond);
			const out = await platform.tenant('t-1');
			expect(out.ok).toBe(false);
		}
	});
});
