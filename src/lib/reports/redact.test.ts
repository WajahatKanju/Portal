import { describe, expect, it } from 'vitest';
import type { ShopData } from '../shop/portal-data';
import { redactForRole } from './redact';

const feed: ShopData = {
	status: 'live', orders: [], inventory: [], summary: [], notifications: [], lastSeenAt: null, asOf: null,
	catalog: [{ id: 'a', name: 'A', sku: 'a', priceMinor: '100', costMinor: '60', category: '', picture: '', unit: '', lowAt: '5', updatedAt: '' }],
	expenses: [{ id: 'e', category: 'Rent', amountMinor: '5', currency: 'PKR', paidAt: '2026-12-01T00:00:00Z', note: '', method: '' }],
	treasury: { accounts: [{ id: 'c', name: 'Cash', kind: 'cash', currency: 'PKR', balanceMinor: '9' }], movements: [] }
};

describe('redactForRole', () => {
	it('keeps everything for someone who may see money', () => {
		expect(redactForRole(feed, true)).toBe(feed);
	});
	it('removes costs, expenses and treasury otherwise, but keeps prices', () => {
		const out = redactForRole(feed, false);
		expect(out.expenses).toEqual([]);
		expect(out.treasury).toBeNull();
		expect(out.catalog[0]).toMatchObject({ costMinor: '0', priceMinor: '100' });
		expect(feed.catalog[0].costMinor).toBe('60'); // the input is not mutated
	});
});
