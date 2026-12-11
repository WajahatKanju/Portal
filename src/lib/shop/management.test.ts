import { describe, expect, it } from 'vitest';
import { createManagementClient, explainManagement } from './management';

type Call = { url: string; init: RequestInit };

function harness(replies: Array<{ status: number; body?: unknown }>) {
	const calls: Call[] = [];
	const fetchFn: typeof fetch = async (input, init) => {
		calls.push({ url: String(input), init: init ?? {} });
		const reply = replies.shift() ?? { status: 500 };
		return new Response(reply.body === undefined ? '' : JSON.stringify(reply.body), {
			status: reply.status,
			headers: { 'content-type': 'application/json' }
		});
	};
	const client = createManagementClient({ baseUrl: 'http://edge/pos', cookie: 'sid=abc', fetchFn });
	return { client, calls };
}

const STAFF = {
	id: 'stf-1',
	name: 'Sana Iqbal',
	phone: '+923004445566',
	role: 'cashier',
	shop_ids: ['shop-1'],
	active: true,
	pin_set: true,
	added_at: '2026-01-01T00:00:00Z'
};

describe('createManagementClient', () => {
	it('lists staff and parses the wire shape', async () => {
		const { client, calls } = harness([{ status: 200, body: { staff: [STAFF, { id: 'bad' }] } }]);
		const result = await client.listStaff('shop-1');
		expect(result).toEqual({
			ok: true,
			value: [
				{
					id: 'stf-1',
					name: 'Sana Iqbal',
					phone: '+923004445566',
					role: 'cashier',
					shopIds: ['shop-1'],
					active: true,
					pinSet: true,
					addedAt: '2026-01-01T00:00:00Z'
				}
			]
		});
		expect(calls[0].url).toBe('http://edge/pos/pos/v1/portal/shops/shop-1/staff');
		expect(calls[0].init.headers).toMatchObject({ Cookie: 'sid=abc', Accept: 'application/json' });
	});

	it('sends a POST to reset a PIN', async () => {
		const { client, calls } = harness([{ status: 200, body: { staff: { ...STAFF, pin_set: false } } }]);
		const result = await client.resetPin('shop-1', 'stf-1');
		expect(result.ok).toBe(true);
		expect(calls[0].url).toBe('http://edge/pos/pos/v1/portal/shops/shop-1/staff/stf-1/pin-reset');
		expect(calls[0].init.method).toBe('POST');
	});

	it('sends the active flag as JSON on PATCH', async () => {
		const { client, calls } = harness([{ status: 200, body: { staff: { ...STAFF, active: false } } }]);
		const result = await client.setStaffActive('shop-1', 'stf-1', false);
		expect(result.ok && result.value.active).toBe(false);
		expect(calls[0].init.method).toBe('PATCH');
		expect(calls[0].init.body).toBe(JSON.stringify({ active: false }));
	});

	it('adjusts stock with a delta or an exact set', async () => {
		const { client, calls } = harness([
			{ status: 200, body: { item: { sku: 'A', available: '12', on_hand: '12' } } },
			{ status: 200, body: { item: { sku: 'A', available: '0', on_hand: '0' } } }
		]);
		expect(await client.adjustStock('shop-1', 'A', { delta: -3 })).toEqual({
			ok: true,
			value: { sku: 'A', available: '12', onHand: '12' }
		});
		await client.adjustStock('shop-1', 'A', { set: 0 });
		expect(calls[0].url).toBe('http://edge/pos/pos/v1/portal/shops/shop-1/inventory/A/adjust');
		expect(calls[0].init.body).toBe(JSON.stringify({ delta: -3 }));
		expect(calls[1].init.body).toBe(JSON.stringify({ set: 0 }));
	});

	it('reports a missing route as unavailable instead of failing silently', async () => {
		const { client } = harness([{ status: 404, body: { error: { message: 'not found' } } }]);
		const result = await client.listStaff('shop-1');
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.available).toBe(false);
			expect(result.message).toContain('not available');
		}
	});

	it('explains a conflict with the server detail', async () => {
		const { client } = harness([{ status: 409, body: { message: 'stock cannot go below zero' } }]);
		const result = await client.adjustStock('shop-1', 'A', { delta: -99 });
		expect(result.ok).toBe(false);
		expect(explainManagement(result)).toBe('stock cannot go below zero');
	});

	it('treats a network failure as a temporary outage', async () => {
		const client = createManagementClient({
			baseUrl: 'http://edge',
			fetchFn: async () => {
				throw new Error('offline');
			}
		});
		const result = await client.listStaff('shop-1');
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.status).toBe(503);
	});

	it('rejects an unexpected success body', async () => {
		const { client } = harness([{ status: 200, body: { staff: [] } }]);
		const result = await client.resetPin('shop-1', 'stf-1');
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.status).toBe(502);
	});
});
