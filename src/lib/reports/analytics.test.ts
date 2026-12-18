import { describe, expect, it } from 'vitest';
import type { CatalogItem, InventoryItem, Order } from '../shop/portal-data';
import {
	byDay, byHour, categoryMix, compact, coverage, delta, expenseSummary, groupProducts, heat, kpis,
	counterRows, describeOrder, hasCounters, mainCurrency, notSelling, receiptNo, paymentMix, productRows, stockHealth, treasurySummary, windowFor
} from './analytics';

// Noon on a Wednesday, local time, so day maths never straddles midnight in any zone.
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime();
const ago = (days: number, hour = 10) => new Date(2026, 11, 16 - days, hour, 0, 0).toISOString();

const order = (id: string, at: string | null, total: number, over: Partial<Order> = {}): Order => ({
	orderId: id, shopId: 's', currency: 'PKR', totalMinor: String(total), occurredAt: at,
	status: 'settled', customer: 'Walk-in', paymentMethod: 'Cash', lines: [], ...over
});
const cat = (sku: string, over: Partial<CatalogItem> = {}): CatalogItem => ({
	id: sku, name: sku, sku, priceMinor: '1000', costMinor: '600', category: 'Grocery', picture: '', unit: '', lowAt: '5', updatedAt: '', ...over
});

describe('windowFor', () => {
	it('today starts at local midnight and has an equal previous window', () => {
		const w = windowFor('today', NOW);
		expect(new Date(w.from).getHours()).toBe(0);
		expect(w.prev && w.to - 1 - w.from).toBeGreaterThan(0);
		expect(w.prev?.to).toBe(w.from);
	});
	it('all has no previous window', () => {
		expect(windowFor('all', NOW).prev).toBeNull();
	});
});

describe('kpis', () => {
	it('counts only settled orders as revenue and reports the rest separately', () => {
		const k = kpis([
			order('a', ago(0), 1000, { lines: [{ sku: 'x', name: 'x', quantity: 3, unitPriceMinor: '1' }] }),
			order('b', ago(0), 500),
			order('c', ago(0), 900, { status: 'correction' }),
			order('d', ago(0), 900, { status: 'voided' })
		]);
		expect(k).toMatchObject({ revenue: 1500, orders: 2, average: 750, units: 3, corrections: 1, voided: 1 });
	});
	it('is all zero with no orders', () => {
		expect(kpis([])).toEqual({ revenue: 0, orders: 0, average: 0, units: 0, corrections: 0, voided: 0 });
	});
});

describe('delta', () => {
	it('is a percent change, and null with nothing before', () => {
		expect(delta(150, 100)).toBe(50);
		expect(delta(50, 100)).toBe(-50);
		expect(delta(10, 0)).toBeNull();
	});
});

describe('byDay', () => {
	it('gives one bucket per day with empty days as zero', () => {
		const w = windowFor('7d', NOW);
		const days = byDay([order('a', ago(0), 100), order('b', ago(2), 300), order('c', ago(2, 15), 200)], w.from, NOW);
		expect(days).toHaveLength(7);
		expect(days[6]).toMatchObject({ revenue: 100, orders: 1 });
		expect(days[4]).toMatchObject({ revenue: 500, orders: 2 });
		expect(days[5]).toMatchObject({ revenue: 0, orders: 0 });
	});
	it('starts at the first sale for "all" and ignores undated orders', () => {
		const days = byDay([order('a', ago(3), 100), order('b', null, 999)], Number.NEGATIVE_INFINITY, NOW);
		expect(days).toHaveLength(4);
		expect(days.reduce((s, d) => s + d.revenue, 0)).toBe(100);
	});
});

describe('byHour and heat', () => {
	it('buckets by local hour', () => {
		const h = byHour([order('a', ago(0, 9), 100), order('b', ago(1, 9), 50), order('c', ago(1, 18), 70)]);
		expect(h[9]).toMatchObject({ revenue: 150, orders: 2 });
		expect(h[18].orders).toBe(1);
	});
	it('counts weekday x hour and tracks the max', () => {
		const wed = new Date(2026, 11, 16).getDay();
		const m = heat([order('a', ago(0, 9), 1), order('b', ago(0, 9), 1), order('c', ago(0, 10), 1), order('v', ago(0, 10), 1, { status: 'voided' })]);
		expect(m.cells[wed][9]).toBe(2);
		expect(m.cells[wed][10]).toBe(1);
		expect(m.max).toBe(2);
	});
});

describe('paymentMix', () => {
	it('shares revenue by method and names the unknown ones', () => {
		const mix = paymentMix([order('a', ago(0), 750), order('b', ago(0), 250, { paymentMethod: '' })]);
		expect(mix[0]).toMatchObject({ label: 'Cash', value: 750, share: 0.75 });
		expect(mix[1].label).toBe('Not recorded');
	});
});

describe('productRows and groupProducts', () => {
	const catalog = [cat('tee-s', { name: 'Tee S', product: 'Tee', variant: 'S' }), cat('tee-m', { product: 'Tee', variant: 'M' }), cat('tea', { costMinor: '0', category: 'Drinks' })];
	const orders = [
		order('a', ago(0), 0, { lines: [{ sku: 'tee-s', name: 'Tee S', quantity: 2, unitPriceMinor: '1000' }, { sku: 'tea', name: 'Tea', quantity: 1, unitPriceMinor: '500' }] }),
		order('b', ago(1), 0, { lines: [{ sku: 'tee-m', name: 'Tee M', quantity: 1, unitPriceMinor: '1000' }] }),
		order('c', ago(1), 0, { status: 'voided', lines: [{ sku: 'tee-m', name: 'Tee M', quantity: 9, unitPriceMinor: '1000' }] })
	];
	it('sums units, revenue and profit from catalog cost, skipping voided orders', () => {
		const rows = productRows(orders, catalog);
		const s = rows.find((r) => r.sku === 'tee-s')!;
		expect(s).toMatchObject({ units: 2, revenue: 2000, profit: 800, variant: 'S', product: 'Tee' });
		expect(rows.find((r) => r.sku === 'tee-m')!.units).toBe(1);
		expect(rows.reduce((t, r) => t + r.share, 0)).toBeCloseTo(1);
	});
	it('has no profit when the catalog has no cost', () => {
		expect(productRows(orders, catalog).find((r) => r.sku === 'tea')!.profit).toBeNull();
	});
	it('folds variants under their product', () => {
		const groups = groupProducts(productRows(orders, catalog));
		const tee = groups.find((g) => g.product === 'Tee')!;
		expect(tee.variants).toHaveLength(2);
		expect(tee.units).toBe(3);
		expect(tee.revenue).toBe(3000);
	});
	it('mixes revenue by category', () => {
		const mix = categoryMix(productRows(orders, catalog));
		expect(mix.map((m) => m.label)).toEqual(['Grocery', 'Drinks']);
	});
	it('lists catalog items that did not sell, by cash tied up', () => {
		const stock: InventoryItem[] = [{ sku: 'tee-m', name: 'x', location: 'a', onHand: '10', reserved: '0', available: '10', updatedAt: null, lowStock: false }];
		const none = notSelling(productRows([orders[0]], catalog), catalog, stock);
		expect(none.map((n) => n.sku)).toEqual(['tee-m']);
		expect(none[0].tiedUp).toBe(6000);
	});
});

describe('stockHealth', () => {
	const stock: InventoryItem[] = [
		{ sku: 'a', name: 'A', location: 'x', onHand: '0', reserved: '0', available: '0', updatedAt: null, lowStock: true },
		{ sku: 'b', name: 'B', location: 'x', onHand: '4', reserved: '0', available: '4', updatedAt: null, lowStock: true },
		{ sku: 'b', name: 'B', location: 'y', onHand: '2', reserved: '0', available: '2', updatedAt: null, lowStock: true },
		{ sku: 'c', name: 'C', location: 'x', onHand: '50', reserved: '0', available: '50', updatedAt: null, lowStock: false }
	];
	const catalog = [cat('a'), cat('b', { lowAt: '8' }), cat('c')];
	it('classifies, sums locations, values stock and estimates cover', () => {
		const sold = productRows([order('o', ago(0), 0, { lines: [{ sku: 'c', name: 'C', quantity: 10, unitPriceMinor: '1000' }] })], catalog);
		const h = stockHealth(stock, catalog, sold, 5);
		expect(h).toMatchObject({ out: 1, low: 1, ok: 1 });
		expect(h.rows[0].sku).toBe('a');
		expect(h.rows.find((r) => r.sku === 'b')!.available).toBe(6);
		expect(h.rows.find((r) => r.sku === 'c')!.cover).toBe(25);
		expect(h.costValue).toBe((0 + 6 + 50) * 600);
	});
});

describe('expenseSummary and treasurySummary', () => {
	const w = windowFor('7d', NOW);
	const exp = (id: string, days: number, amt: number, category = 'Rent', currency = 'PKR') => ({ id, category, amountMinor: String(amt), currency, paidAt: ago(days), note: '', method: '' });
	it('totals per category and day within the window and currency', () => {
		const s = expenseSummary([exp('1', 0, 500), exp('2', 1, 300, 'Power'), exp('3', 20, 9999), exp('4', 0, 7, 'Rent', 'USD')], 'PKR', w, NOW);
		expect(s.total).toBe(800);
		expect(s.count).toBe(2);
		expect(s.byCategory[0]).toMatchObject({ label: 'Rent', value: 500 });
		expect(s.byDay).toHaveLength(7);
		expect(s.biggest[0].id).toBe('1');
	});
	it('sums balances and in/out flows', () => {
		const t = treasurySummary(
			{
				accounts: [{ id: 'c', name: 'Cash drawer', kind: 'cash', currency: 'PKR', balanceMinor: '7000' }, { id: 'b', name: 'Bank', kind: 'bank', currency: 'PKR', balanceMinor: '3000' }],
				movements: [
					{ id: '1', accountId: 'c', direction: 'in', amountMinor: '400', currency: 'PKR', occurredAt: ago(0), note: '' },
					{ id: '2', accountId: 'b', direction: 'out', amountMinor: '100', currency: 'PKR', occurredAt: ago(1), note: '' }
				]
			},
			'PKR', w, NOW
		);
		expect(t.balance).toBe(10000);
		expect(t.accounts[0]).toMatchObject({ name: 'Cash drawer', share: 0.7 });
		expect(t).toMatchObject({ moneyIn: 400, moneyOut: 100 });
		expect(t.recent[0].account).toBe('Cash drawer');
	});
});

describe('small helpers', () => {
	it('picks the commonest currency', () => {
		expect(mainCurrency([order('a', null, 1, { currency: 'USD' }), order('b', null, 1, { currency: 'USD' }), order('c', null, 1)])).toBe('USD');
		expect(mainCurrency([])).toBe('PKR');
	});
	it('describes coverage', () => {
		expect(coverage([order('a', ago(4), 1), order('b', ago(0), 1)])).toMatchObject({ count: 2, days: 5 });
		expect(coverage([]).first).toBeNull();
	});
	it('compacts money', () => {
		expect(compact(150_000)).toBe('1,500');
		expect(compact(2_500_000)).toBe('25.0k');
		expect(compact(250_000_000)).toBe('2.5M');
	});
});

describe('order wording', () => {
	it('says what was sold, not the id', () => {
		const l = (name: string, quantity = 1) => ({ sku: name, name, quantity, unitPriceMinor: '1' });
		expect(describeOrder({ orderId: 'ORD-1', lines: [l('Tea')], paymentMethod: 'Cash' })).toBe('Tea');
		expect(describeOrder({ orderId: 'ORD-1', lines: [l('Tea', 2)], paymentMethod: 'Cash' })).toBe('2 × Tea');
		expect(describeOrder({ orderId: 'ORD-1', lines: [l('Tea'), l('Rice'), l('Oil')], paymentMethod: '' })).toBe('Tea + 2 more');
		expect(describeOrder({ orderId: 'ORD-1', lines: [], paymentMethod: 'Card' })).toBe('Card sale');
		expect(describeOrder({ orderId: 'ORD-1', lines: [], paymentMethod: '' })).toBe('Sale');
	});
	it('shortens receipt numbers', () => {
		expect(receiptNo('ORD-1001')).toBe('1001');
		expect(receiptNo('3-5017')).toBe('5017');
		expect(receiptNo('9f2c4a10-77aa-4b1e-8d2e-000000000001')).toBe('000000000001');
		expect(receiptNo('ABCDEFGHIJKL')).toBe('ABCDEFGH');
	});
});

describe('counterRows', () => {
	const at = (id: string, name: string, cashier: string, hour: number, total: number, status: Order['status'] = 'settled') =>
		order(`${id}${hour}${total}`, ago(0, hour), total, { terminalId: id, terminalName: name, cashier, status });
	const orders = [
		at('C1', 'Counter 1', 'Sana', 10, 600), at('C1', 'Counter 1', 'Sana', 10, 200), at('C1', 'Counter 1', 'Bilal', 18, 200),
		at('EX', 'Express lane', 'Hira', 9, 200), at('EX', 'Express lane', 'Hira', 9, 99999, 'voided'),
		order('plain', ago(0), 100)
	];
	it('ranks counters, names their cashiers and ignores voids', () => {
		const rows = counterRows(orders);
		expect(rows.map((r) => r.name)).toEqual(['Counter 1', 'Express lane', 'Unassigned']);
		expect(rows[0]).toMatchObject({ orders: 3, revenue: 1000, average: 333, peakHour: 10 });
		expect(rows[0].cashiers.map((c) => c.name)).toEqual(['Sana', 'Bilal']);
		expect(rows[1].revenue).toBe(200);
		expect(rows.reduce((t, r) => t + r.share, 0)).toBeCloseTo(1);
	});
	it('knows whether any order names a counter', () => {
		expect(hasCounters(orders)).toBe(true);
		expect(hasCounters([order('x', null, 1)])).toBe(false);
	});
});
