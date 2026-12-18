import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ShopData } from '../../../../../lib/shop/portal-data';

let search = '?p=all';
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return new URL(`http://portal.test/shops/s1/overview${search}`);
		},
		params: { id: 's1' },
		data: {}
	}
}));

import Overview from './overview/+page.svelte';
import Sales from './sales/+page.svelte';
import Products from './products/+page.svelte';
import Stock from './stock/+page.svelte';
import Expenses from './expenses/+page.svelte';
import Money from './money/+page.svelte';

beforeAll(() => {
	// Reduced motion: numbers show their final value at once.
	window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const at = (days: number, hour: number) => new Date(2026, 11, 16 - days, hour, 0, 0).toISOString();
const line = (sku: string, name: string, quantity: number, unit: number, extra = {}) => ({ sku, name, quantity, unitPriceMinor: String(unit), ...extra });

const feed = (over: Partial<ShopData> = {}): ShopData => ({
	status: 'live',
	asOf: at(0, 11),
	lastSeenAt: at(0, 11),
	notifications: [],
	summary: [],
	orders: [
		{ orderId: 'ORD-1', shopId: 's1', currency: 'PKR', totalMinor: '300000', occurredAt: at(0, 10), status: 'settled', customer: 'Walk-in', paymentMethod: 'Cash', lines: [line('tee-m', 'Tee M', 2, 100000, { product: 'Tee', variant: 'M' }), line('tea', 'Tea', 2, 50000)] },
		{ orderId: 'ORD-2', shopId: 's1', currency: 'PKR', totalMinor: '100000', occurredAt: at(1, 18), status: 'settled', customer: 'Walk-in', paymentMethod: 'Card', lines: [line('tee-s', 'Tee S', 1, 100000, { product: 'Tee', variant: 'S' })] },
		{ orderId: 'ORD-3', shopId: 's1', currency: 'PKR', totalMinor: '50000', occurredAt: at(2, 9), status: 'voided', customer: 'Walk-in', paymentMethod: 'Cash', lines: [] }
	],
	inventory: [
		{ sku: 'tee-m', name: 'Tee M', location: 'a', onHand: '0', reserved: '0', available: '0', updatedAt: null, lowStock: true },
		{ sku: 'tea', name: 'Tea', location: 'a', onHand: '3', reserved: '0', available: '3', updatedAt: null, lowStock: true },
		{ sku: 'tee-s', name: 'Tee S', location: 'a', onHand: '40', reserved: '0', available: '40', updatedAt: null, lowStock: false }
	],
	catalog: [
		{ id: 'tee-m', name: 'Tee M', sku: 'tee-m', priceMinor: '100000', costMinor: '60000', category: 'Clothing', picture: '', unit: '', lowAt: '5', updatedAt: '', product: 'Tee', variant: 'M' },
		{ id: 'tee-s', name: 'Tee S', sku: 'tee-s', priceMinor: '100000', costMinor: '60000', category: 'Clothing', picture: '', unit: '', lowAt: '5', updatedAt: '', product: 'Tee', variant: 'S' },
		{ id: 'tea', name: 'Tea', sku: 'tea', priceMinor: '50000', costMinor: '30000', category: 'Drinks', picture: '', unit: '', lowAt: '5', updatedAt: '' },
		{ id: 'idle', name: 'Dusty tin', sku: 'idle', priceMinor: '1000', costMinor: '500', category: 'Other', picture: '', unit: '', lowAt: '5', updatedAt: '' }
	],
	expenses: [{ id: 'e1', category: 'Rent', amountMinor: '80000', currency: 'PKR', paidAt: at(1, 9), note: 'December', method: 'Bank' }],
	treasury: {
		accounts: [{ id: 'cash', name: 'Cash drawer', kind: 'cash', currency: 'PKR', balanceMinor: '700000' }, { id: 'bank', name: 'Meezan account', kind: 'bank', currency: 'PKR', balanceMinor: '300000' }],
		movements: [{ id: 'm1', accountId: 'cash', direction: 'in', amountMinor: '300000', currency: 'PKR', occurredAt: at(0, 10), note: 'Cash sales' }]
	},
	...over
});

const props = (f: ShopData | null = feed(), canMoney = true) => ({ data: { shopId: 's1', shopName: 'Main', failure: null, code: null, feed: f, canMoney, generatedAt: NOW.toISOString() } as never });

describe('overview', () => {
	it('tells the story in words and shows the headline numbers', () => {
		render(Overview, { props: props() });
		expect(screen.getByText(/took/)).toBeTruthy();
		expect(screen.getAllByText('Sales').length).toBeGreaterThan(0);
		expect(screen.getAllByText('PKR 4,000').length).toBeGreaterThan(0); // 3,000 + 1,000 settled
	});
	it('points to stock that needs action', () => {
		render(Overview, { props: props() });
		expect(screen.getByRole('link', { name: /2 products need restocking/ })).toBeTruthy();
	});
	it('says so when nothing sold in the period', () => {
		search = '?p=today';
		render(Overview, { props: props(feed({ orders: [] })) });
		expect(screen.getByRole('heading', { name: 'No sales in this period' })).toBeTruthy();
		search = '?p=all';
	});
});

describe('sales', () => {
	it('lists orders and filters by payment method', async () => {
		render(Sales, { props: props() });
		expect(screen.getByRole('link', { name: 'Tee S' })).toBeTruthy(); // ORD-2 is called by what it sold
		expect(screen.getByRole('link', { name: /Tee M/ })).toBeTruthy();
		await fireEvent.click(screen.getByRole('button', { name: 'Card' }));
		expect(screen.queryByRole('link', { name: /Tee M/ })).toBeNull();
		expect(screen.getByRole('link', { name: 'Tee S' })).toBeTruthy();
	});
	it('searches by item, cashier or receipt number', async () => {
		render(Sales, { props: props() });
		await fireEvent.input(screen.getByLabelText('Search orders'), { target: { value: 'tea' } });
		expect(screen.queryByRole('link', { name: 'Tee S' })).toBeNull();
		expect(screen.getByRole('link', { name: /Tee M/ })).toBeTruthy();
	});
});

describe('products', () => {
	it('groups variants under their product and expands them', async () => {
		render(Products, { props: props() });
		const row = screen.getByRole('button', { name: /Tee/ });
		expect(screen.queryByText(/last sold/)).toBeNull();
		await fireEvent.click(row);
		expect(screen.getAllByText(/last sold/).length).toBe(2);
	});
	it('lists catalog items that did not sell', () => {
		render(Products, { props: props() });
		expect(screen.getByText('Dusty tin')).toBeTruthy();
	});
	it('hides profit from people without money access', () => {
		render(Products, { props: props(feed({ catalog: feed().catalog.map((c) => ({ ...c, costMinor: '0' })) }), false) });
		expect(screen.queryByText('Gross profit')).toBeNull();
	});
	it('falls back to the price list when sales carry no items', () => {
		render(Products, { props: props(feed({ orders: feed().orders.map((o) => ({ ...o, lines: [] })) })) });
		expect(screen.getByRole('heading', { name: /isn't reaching the portal yet/ })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Price list' })).toBeTruthy();
	});
});

describe('stock', () => {
	it('sorts the urgent first and filters', async () => {
		render(Stock, { props: props() });
		expect(screen.getAllByText('Out').length).toBeGreaterThan(0); // filter chip and the row's pill
		await fireEvent.click(screen.getByRole('button', { name: 'Low' }));
		expect(screen.queryByText('Tee S')).toBeNull();
	});
	it('does not show cost value without money access', () => {
		render(Stock, { props: props(feed(), false) });
		expect(screen.queryByText('Stock value (at cost)')).toBeNull();
	});
});

describe('expenses and money', () => {
	it('shows expenses', () => {
		render(Expenses, { props: props() });
		expect(screen.getAllByText('Rent').length).toBeGreaterThan(0);
	});
	it('explains when no expenses are reported', () => {
		render(Expenses, { props: props(feed({ expenses: [] })) });
		expect(screen.getByRole('heading', { name: 'No expenses reported yet' })).toBeTruthy();
	});
	it('refuses both pages to people without money access', () => {
		render(Expenses, { props: props(feed(), false) });
		render(Money, { props: props(feed(), false) });
		expect(screen.getAllByRole('heading', { name: 'Owners only' })).toHaveLength(2);
		expect(screen.queryByText('Rent')).toBeNull();
	});
	it('shows accounts and movements', () => {
		render(Money, { props: props() });
		expect(screen.getByText('💵 Cash drawer')).toBeTruthy();
		expect(screen.getByText('Cash sales')).toBeTruthy();
	});
	it('explains when no treasury is reported', () => {
		render(Money, { props: props(feed({ treasury: null })) });
		expect(screen.getByRole('heading', { name: 'No money accounts reported yet' })).toBeTruthy();
	});
});
