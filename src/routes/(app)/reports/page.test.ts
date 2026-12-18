import { render, screen, within } from '@testing-library/svelte';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ShopData } from '../../../lib/shop/portal-data';

vi.mock('$app/state', () => ({ page: { url: new URL('http://portal.test/reports?p=all'), params: {}, data: {} } }));
vi.mock('$app/navigation', () => ({ invalidateAll: async () => {}, afterNavigate: () => {} }));

import Page from './+page.svelte';

beforeAll(() => {
	window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

const NOW = new Date(2026, 11, 16, 12, 0, 0);
const at = (days: number, h: number) => new Date(2026, 11, 16 - days, h, 0, 0).toISOString();
const sale = (id: string, total: number, sku: string, name: string, units: number, counter: string, h = 10) => ({
	orderId: id, shopId: '', currency: 'PKR', totalMinor: String(total), occurredAt: at(0, h), status: 'settled' as const, customer: '',
	paymentMethod: 'Cash', terminalId: counter, terminalName: counter, cashier: 'Sana', lines: [{ sku, name, quantity: units, unitPriceMinor: String(total / units) }]
});
const feed = (orders: ShopData['orders'], stockAvailable = '50'): ShopData => ({
	status: 'live', asOf: at(0, 11), lastSeenAt: at(0, 11), notifications: [], summary: [], expenses: [], treasury: null,
	orders,
	inventory: [{ sku: 'tea', name: 'Tea', location: 'a', onHand: stockAvailable, reserved: '0', available: stockAvailable, updatedAt: null, lowStock: false }],
	catalog: [{ id: 'tea', name: 'Tea', sku: 'tea', priceMinor: '1000', costMinor: '600', category: 'Drinks', picture: '', unit: '', lowAt: '5', updatedAt: '' }]
});

const data = (reports: { id: string; name: string; main: boolean; feed: ShopData | null }[], over = {}) =>
	({ businessName: 'Al-Noor Supermarkets', failure: null, needsMfa: false, canMoney: true, generatedAt: NOW.toISOString(), reports, ...over }) as never;

const reports = [
	{ id: 'a', name: 'Gulberg', main: false, feed: feed([sale('1', 100000, 'tea', 'Tea', 10, 'Counter 1')], '0') },
	{ id: 'b', name: 'DHA Phase 5', main: true, feed: feed([sale('1', 300000, 'tea', 'Tea', 30, 'Counter 1'), sale('2', 200000, 'tea', 'Tea', 20, 'Self-checkout', 14)]) },
	{ id: 'c', name: 'Airport Road', main: false, feed: null }
];

describe('all-branches overview', () => {
	it('adds the branches up and says so in words', () => {
		render(Page, { props: { data: data(reports) } });
		expect(screen.getByText(/2 branches/, { selector: 'b' })).toBeTruthy();
		expect(screen.getAllByText('PKR 6,000').length).toBeGreaterThan(0);
	});

	it('ranks branches by sales and shows the one that is not reporting', () => {
		render(Page, { props: { data: data(reports) } });
		const league = screen.getByRole('heading', { name: 'Branch league' }).closest('section')!;
		const names = within(league).getAllByRole('link').map((a) => a.querySelector('strong')?.textContent);
		expect(names).toEqual(['DHA Phase 5', 'Gulberg', 'Airport Road']);
		expect(within(league).getByText('Not reporting right now')).toBeTruthy();
		expect(screen.getByRole('status').textContent).toContain('Airport Road is not reporting');
	});

	it('links every branch to its own overview', () => {
		render(Page, { props: { data: data(reports) } });
		const league = screen.getByRole('heading', { name: 'Branch league' }).closest('section')!;
		expect(within(league).getAllByRole('link')[0].getAttribute('href')).toBe('/shops/b/overview');
	});

	it('names the counters of each branch in the leaderboard', () => {
		render(Page, { props: { data: data(reports) } });
		const board = screen.getByRole('heading', { name: 'Busiest counters' }).closest('section')!;
		expect(within(board).getByText('DHA Phase 5 · Counter 1')).toBeTruthy();
		expect(within(board).getByText('DHA Phase 5 · Self-checkout')).toBeTruthy();
		expect(within(board).getByText('Gulberg · Counter 1')).toBeTruthy();
	});

	it('shows who sells what, branch by branch', () => {
		render(Page, { props: { data: data(reports) } });
		const table = screen.getByRole('table');
		const row = within(table).getByRole('row', { name: /Tea/ });
		expect(within(row).getAllByRole('cell').map((c) => c.textContent?.trim())).toEqual(['10', '50', '60']);
	});

	it('names which branches are out of a product', () => {
		render(Page, { props: { data: data(reports) } });
		const watch = screen.getByRole('heading', { name: 'Stock watch' }).closest('section')!;
		expect(within(watch).getByText(/Out in Gulberg/)).toBeTruthy();
	});

	it('asks for the authenticator instead of showing numbers', () => {
		render(Page, { props: { data: data([], { needsMfa: true }) } });
		expect(screen.getByRole('link', { name: 'Finish account setup' })).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Branch league' })).toBeNull();
	});

	it('offers to add a branch when there are none', () => {
		render(Page, { props: { data: data([]) } });
		expect(screen.getByRole('link', { name: 'Add a branch' })).toBeTruthy();
	});

	it('keeps money out of view without money access', () => {
		render(Page, { props: { data: data(reports, { canMoney: false }) } });
		expect(screen.queryByText('Money on hand')).toBeNull();
		expect(screen.queryByText('Spent')).toBeNull();
	});
});
