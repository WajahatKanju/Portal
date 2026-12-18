import { describe, expect, it } from 'vitest';
import type { MonitorSnapshot } from './monitor';
import {
	LOW_STOCK_THRESHOLD,
	inventoryFrom,
	orderFrom,
	ordersFrom,
	parseShopData,
	shopDataFrom,
	summaryFrom
} from './portal-data';

const snapshot = (over: Partial<MonitorSnapshot> = {}): MonitorSnapshot => ({
	status: 'live',
	stock: [],
	recentSales: [],
	catalog: [],
	recentNotifications: [],
	expenses: [],
	treasury: null,
	totalsMinor: {},
	lastSeenAt: null,
	asOf: null,
	...over
});

describe('ordersFrom', () => {
	it('maps a sale to an order and defaults the fields a plain Sync snapshot omits', () => {
		const orders = ordersFrom(
			snapshot({ recentSales: [{ orderId: 'o1', currency: 'PKR', totalMinor: '1250', occurredAt: '2026-12-10T10:00:00Z' }] }),
			'shop-1'
		);
		expect(orders).toEqual([
			{
				orderId: 'o1',
				shopId: 'shop-1',
				currency: 'PKR',
				totalMinor: '1250',
				occurredAt: '2026-12-10T10:00:00Z',
				status: 'settled',
				customer: 'Walk-in',
				paymentMethod: '',
				lines: []
			}
		]);
	});

	it('newest first, with undated orders last and stable by id', () => {
		const orders = ordersFrom(
			snapshot({
				recentSales: [
					{ orderId: 'old', currency: 'PKR', totalMinor: '1', occurredAt: '2026-12-10T09:00:00Z' },
					{ orderId: 'undated', currency: 'PKR', totalMinor: '2', occurredAt: null },
					{ orderId: 'new', currency: 'PKR', totalMinor: '3', occurredAt: '2026-12-10T11:00:00Z' }
				]
			}),
			'shop-1'
		);
		expect(orders.map((order) => order.orderId)).toEqual(['new', 'old', 'undated']);
	});

	it('normalizes producer status aliases and keeps optional line items', () => {
		const [order] = ordersFrom(
			snapshot({
				recentSales: [
					{
						orderId: 'o1',
						currency: 'PKR',
						totalMinor: '1000',
						occurredAt: '2026-12-10T10:00:00Z',
						status: 'refunded',
						customer: 'Sana',
						paymentMethod: 'Card',
						lines: [
							{ sku: 'A', name: 'Tea', quantity: 2, unitPriceMinor: '500' },
							{ sku: 'B', name: '', quantity: 1, unitPriceMinor: '0' }
						]
					}
				]
			}),
			'shop-1'
		);
		expect(order.status).toBe('correction');
		expect(order.customer).toBe('Sana');
		expect(order.paymentMethod).toBe('Card');
		expect(order.lines).toEqual([
			{ sku: 'A', name: 'Tea', quantity: 2, unitPriceMinor: '500' },
			{ sku: 'B', name: 'B', quantity: 1, unitPriceMinor: '0' }
		]);
	});

	it('find returns null when the order is not in the recent feed', () => {
		expect(orderFrom(snapshot(), 'shop-1', 'missing')).toBeNull();
	});
});

describe('inventoryFrom', () => {
	it('marks low and out-of-stock rows and sorts by name', () => {
		const rows = inventoryFrom(
			snapshot({
				stock: [
					{ sku: 'Z', location: 'Back', onHand: '0', reserved: '0', available: '0' },
					{ sku: 'A', location: 'Front', onHand: '50', reserved: '0', available: '50' },
					{ sku: 'M', location: 'Front', onHand: '9', reserved: '4', available: '5', name: 'Milk' }
				]
			})
		);
		expect(rows.map((row) => row.sku)).toEqual(['A', 'M', 'Z']);
		expect(rows.find((row) => row.sku === 'A')?.lowStock).toBe(false);
		expect(rows.find((row) => row.sku === 'M')?.lowStock).toBe(true);
		expect(rows.find((row) => row.sku === 'Z')?.lowStock).toBe(true);
		expect(rows.find((row) => row.sku === 'M')?.name).toBe('Milk');
		expect(rows.find((row) => row.sku === 'Z')?.name).toBe('Z');
	});

	it('treats anything above the threshold as healthy', () => {
		const [row] = inventoryFrom(
			snapshot({
				stock: [{ sku: 'A', location: 'Front', onHand: String(LOW_STOCK_THRESHOLD + 1), reserved: '0', available: String(LOW_STOCK_THRESHOLD + 1) }]
			})
		);
		expect(row.lowStock).toBe(false);
	});

	it('does not flag a row whose available value is not a plain integer', () => {
		const [row] = inventoryFrom(
			snapshot({ stock: [{ sku: 'A', location: 'Front', onHand: '?', reserved: '0', available: '1e3' }] })
		);
		expect(row.lowStock).toBe(false);
	});
});

describe('summaryFrom', () => {
	it('totals per currency with BigInt precision and counts units', () => {
		const orders = ordersFrom(
			snapshot({
				recentSales: [
					{
						orderId: 'o1',
						currency: 'PKR',
						totalMinor: '9007199254740993',
						occurredAt: null,
						lines: [
							{ sku: 'A', name: 'A', quantity: 2, unitPriceMinor: '1' },
							{ sku: 'B', name: 'B', quantity: 3, unitPriceMinor: '1' }
						]
					},
					{ orderId: 'o2', currency: 'PKR', totalMinor: '7', occurredAt: null },
					{ orderId: 'o3', currency: 'USD', totalMinor: '10', occurredAt: null }
				]
			}),
			'shop-1'
		);
		expect(summaryFrom(orders)).toEqual([
			{ currency: 'PKR', totalMinor: '9007199254741000', orderCount: 2, averageMinor: '4503599627370500', itemCount: 5 },
			{ currency: 'USD', totalMinor: '10', orderCount: 1, averageMinor: '10', itemCount: 0 }
		]);
	});
});

describe('shopDataFrom and parseShopData', () => {
	it('round-trips the projected shop data through JSON', () => {
		const data = shopDataFrom(
			snapshot({
				stock: [{ sku: 'A', location: 'Front', onHand: '9', reserved: '0', available: '9', name: 'Tea' }],
				recentSales: [{ orderId: 'o1', currency: 'PKR', totalMinor: '500', occurredAt: '2026-12-10T10:00:00Z' }]
			}),
			'shop-1'
		);
		expect(parseShopData(JSON.parse(JSON.stringify(data)))).toEqual(data);
	});

	it('rejects a body that is not the portal shape', () => {
		expect(parseShopData(null)).toBeNull();
		expect(parseShopData({ orders: [] })).toBeNull();
		expect(parseShopData({ orders: [], inventory: [], catalog: [] })).not.toBeNull();
	});

	it('drops malformed orders but keeps the valid ones', () => {
		const parsed = parseShopData({
			status: 'live',
			orders: [
				{ orderId: '', currency: 'PKR', totalMinor: '1' },
				{ orderId: 'ok', currency: 'PKR', totalMinor: 'not-a-number' },
				{ orderId: 'good', currency: 'PKR', totalMinor: '5' }
			],
			inventory: [],
			catalog: []
		});
		expect(parsed?.orders.map((order) => order.orderId)).toEqual(['good']);
		expect(parsed?.orders[0].status).toBe('settled');
	});
});

describe('sales without a time', () => {
	it('keep the newest-first order Sync sent', () => {
		const sales = ['Z-new', 'A-old'].map((orderId) => ({ orderId, currency: 'PKR', totalMinor: '1', occurredAt: null }));
		expect(ordersFrom(snapshot({ recentSales: sales }), 's').map((o) => o.orderId)).toEqual(['Z-new', 'A-old']);
	});
});
