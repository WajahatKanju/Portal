import { describe, expect, it } from 'vitest';
import type { ShopData } from '../shop/portal-data';
import { counterRows, kpis } from './analytics';
import { mergeFeeds } from './merge';

const feed = (over: Partial<ShopData> = {}): ShopData => ({
	status: 'live', orders: [], inventory: [], catalog: [], summary: [], notifications: [], expenses: [], treasury: null, lastSeenAt: null, asOf: null, ...over
});
const order = (id: string, total: number, terminal = 'C1') => ({
	orderId: id, shopId: '', currency: 'PKR', totalMinor: String(total), occurredAt: '2026-12-16T10:00:00Z',
	status: 'settled' as const, customer: '', paymentMethod: 'Cash', lines: [], terminalId: terminal, terminalName: `Counter ${terminal}`
});

describe('mergeFeeds', () => {
	const a = { id: 'a', name: 'Gulberg', feed: feed({ orders: [order('1', 100)], lastSeenAt: '2026-12-16T10:05:00Z', asOf: '2026-12-16T10:00:00Z' }) };
	const b = { id: 'b', name: 'DHA', feed: feed({ orders: [order('1', 300)], status: 'catching-up', lastSeenAt: '2026-12-16T11:00:00Z' }) };

	it('adds branches up, keeping same order ids apart', () => {
		const m = mergeFeeds([a, b]);
		expect(new Set(m.orders.map((o) => o.orderId)).size).toBe(2);
		expect(kpis(m.orders).revenue).toBe(400);
		expect(m.status).toBe('catching-up');
		expect(m.lastSeenAt).toBe('2026-12-16T11:00:00Z');
	});
	it('keeps each branch\'s counters separate and labelled', () => {
		const rows = counterRows(mergeFeeds([a, b]).orders);
		expect(rows.map((r) => r.name).sort()).toEqual(['DHA · Counter C1', 'Gulberg · Counter C1']);
	});
	it('matches products by SKU and joins treasury accounts with their branch', () => {
		const cat = (name: string) => ({ id: 'tea', name, sku: 'tea', priceMinor: '1', costMinor: '1', category: '', picture: '', unit: '', lowAt: '5', updatedAt: '' });
		const t = (id: string) => ({ accounts: [{ id: 'cash', name: 'Cash', kind: 'cash', currency: 'PKR', balanceMinor: id }], movements: [] });
		const m = mergeFeeds([{ ...a, feed: feed({ catalog: [cat('Tea A')], treasury: t('5') }) }, { ...b, feed: feed({ catalog: [cat('Tea B')], treasury: t('7') }) }]);
		expect(m.catalog).toHaveLength(1);
		expect(m.catalog[0].name).toBe('Tea A');
		expect(m.treasury?.accounts.map((x) => x.name)).toEqual(['Gulberg · Cash', 'DHA · Cash']);
	});
	it('has no treasury when no branch reports one', () => {
		expect(mergeFeeds([a, b]).treasury).toBeNull();
	});
});
