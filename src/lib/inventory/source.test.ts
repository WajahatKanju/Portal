import { afterEach, describe, expect, it, vi } from 'vitest';
import { Refused } from './changes';
import { changeProduct, createProduct, loadCatalogFromMonitor } from './source';

const SHOP = '11111111-1111-4111-8111-111111111111';
const OWNER = { tenantId: 't-1', assurance: 'mfa', role: 'owner' };
const feed = { installation_id: 'till-1', reported_at: '2026-12-16T10:00:00Z', items: [
	{ product_id: 'p1', name: 'Green Tea', sku: 'TEA-G', location: 'shop-1', cost_minor: 300, price_minor: 500, on_hand: 12, available: 12 }
] };

type Call = { url: string; method: string; body: unknown };
function platform(opts: { refuseKind?: string } = {}) {
	const calls: Call[] = [];
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		const body = init?.body ? JSON.parse(String(init.body)) : undefined;
		const method = init?.method ?? 'GET';
		calls.push({ url, method, body });
		const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
		if (url.endsWith('/v1/tenants/t-1')) return json(200, { id: 't-1', display_name: 'Demo', shops: [{ id: SHOP, name: 'Main', main: true, status: 'active' }] });
		if (url.endsWith(`/v1/shops/${SHOP}/catalog`)) return json(200, feed);
		if (url.endsWith(`/v1/shops/${SHOP}/control-commands`) && method === 'POST') {
			if (body.kind === opts.refuseKind) return json(400, { message: 'Platform refused this.' });
			return json(201, { id: `cmd-${calls.length}`, seq: calls.length, kind: body.kind });
		}
		return json(404, {});
	});
	return calls;
}
const event = (owner: object | null) => ({ locals: { owner } as never, request: new Request('http://portal.test/', { headers: { cookie: 'a=b' } }) });
afterEach(() => vi.unstubAllGlobals());

describe('products from the till', () => {
	it('lists what the till reported, with cost for people who may see money and without for those who may not', async () => {
		platform();
		const owner = await loadCatalogFromMonitor(event(OWNER));
		expect(owner.products).toMatchObject([{ id: 'TEA-G', priceMinor: 500, costMinor: 300 }]);
		expect(owner.asOf).toEqual({ [SHOP]: '2026-12-16T10:00:00Z' });
		const cashier = await loadCatalogFromMonitor(event({ ...OWNER, role: 'cashier' }));
		expect(cashier.products[0].costMinor).toBeUndefined();
		expect((await loadCatalogFromMonitor(event(null))).products).toEqual([]);
	});

	it('says so, instead of showing nothing, when the server cannot be asked', async () => {
		vi.stubGlobal('fetch', async () => { throw new Error('down'); });
		const result = await loadCatalogFromMonitor(event(OWNER));
		expect(result.products).toEqual([]);
		expect(result.failure).toBeTruthy();
	});

	it('sends a price change as an order to the right shop', async () => {
		const calls = platform();
		const sent = await changeProduct(event(OWNER), 'TEA-G', 'edit', (p) => { p.priceMinor = 650; });
		const order = calls.find((c) => c.method === 'POST')!;
		expect(order.body).toMatchObject({ kind: 'pricing.set_base_price', payload: { sku: 'TEA-G', location: 'shop-1', unit_price_minor: 650 } });
		expect(sent.lines).toHaveLength(1);
	});

	it('refuses people who may not edit, products it does not know, and changes that change nothing', async () => {
		platform();
		await expect(changeProduct(event({ ...OWNER, role: 'cashier' }), 'TEA-G', 'edit', () => {})).rejects.toThrow(Refused);
		await expect(changeProduct(event(OWNER), 'NOPE', 'edit', () => {})).rejects.toThrow(/couldn’t find/);
		await expect(changeProduct(event(OWNER), 'TEA-G', 'edit', () => {})).rejects.toThrow(/Nothing changed/);
	});

	it('stops at a refusal and says how many orders already went', async () => {
		platform({ refuseKind: 'catalog.update_sku_cost' });
		await expect(
			changeProduct(event(OWNER), 'TEA-G', 'edit', (p) => { p.priceMinor = 650; p.costMinor = 320; })
		).rejects.toThrow(/Platform refused this\. 1 of 2 were already sent/);
	});

	it('adds a product as one order, and refuses a code the shop already has', async () => {
		const calls = platform();
		const input = { shopId: SHOP, name: 'Black Tea', brand: '', category: 'Tea', sku: 'TEA-B', costMinor: 250, priceMinor: 450, quantity: 8 };
		await createProduct(event(OWNER), input);
		expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
			kind: 'catalog.quick_add_product',
			payload: { name: 'Black Tea', sku: 'TEA-B', cost_minor: 250, price_minor: 450, quantity: 8, location: 'shop-1' }
		});
		await expect(createProduct(event(OWNER), { ...input, sku: 'TEA-G' })).rejects.toThrow(/already has a product/);
		await expect(createProduct(event(OWNER), { ...input, shopId: 'someone-elses' })).rejects.toThrow(/Choose one of your shops/);
		await expect(createProduct(event({ ...OWNER, role: 'cashier' }), input)).rejects.toThrow(Refused);
	});
});
