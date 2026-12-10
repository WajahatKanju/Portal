// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { loadShopList } from './list';

const owner = { tenantId: 't1', assurance: 'password' };
const reply = (status: number, body: unknown) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('loadShopList', () => {
	it('asks for the owner tenant, forwards the cookie and puts the main shop first', async () => {
		const fetchFn = reply(200, {
			tenant_id: 't1',
			display_name: 'Store',
			shops: [
				{ id: 'b', name: 'Branch', status: 'active', main: false },
				{ id: 'm', name: 'Main', status: 'active', main: true }
			]
		});
		const list = await loadShopList(owner, 'session=1', 'http://edge', fetchFn);

		expect(list.failure).toBeNull();
		expect(list.shops.map((s) => s.id)).toEqual(['m', 'b']);
		const [url, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(url).toBe('http://edge/v1/tenants/t1');
		expect(init?.headers).toMatchObject({ Cookie: 'session=1' });
	});

	it('reports a failure instead of an empty list', async () => {
		for (const status of [403, 500]) {
			const list = await loadShopList(owner, 'c', 'http://edge', reply(status, {}));
			expect(list.shops).toEqual([]);
			expect(list.failure).toBeTruthy();
		}
	});

	it('does not call Platform when signed out', async () => {
		const fetchFn = reply(200, {});
		await loadShopList(null, '', 'http://edge', fetchFn);
		expect(fetchFn).not.toHaveBeenCalled();
	});
});
