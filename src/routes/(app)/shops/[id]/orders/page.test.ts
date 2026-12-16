import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const order = (id: string, status: 'settled' | 'voided', totalMinor: string) => ({
	orderId: id, shopId: 's1', currency: 'PKR', totalMinor, occurredAt: '2026-12-12T09:00:00Z',
	status, customer: 'Walk-in', paymentMethod: '', lines: []
});

const base = {
	owner: null,
	shopId: 's1',
	shop: { id: 's1', name: 'Main Branch', status: 'active', main: true },
	failure: null as string | null,
	code: null as string | null,
	freshness: { status: 'live' as const, asOf: '2026-12-12T10:00:00Z', lastSeenAt: '2026-12-12T09:59:00Z' },
	orders: [order('ORDER-1001', 'settled', '245000'), order('ORDER-1002', 'voided', '89900')],
	summary: [{ currency: 'PKR', totalMinor: '334900', orderCount: 2, averageMinor: '167450', itemCount: 0 }]
};

describe('orders page', () => {
	it('lists orders with formatted totals and a link to each', () => {
		render(Page, { props: { data: base } });
		expect(screen.getByText('PKR 2,450.00')).toBeTruthy();
		// A sale with no items is called by how it was paid, with the receipt number beside it, never a bare id.
		const link = screen.getAllByRole('link', { name: /sale/i })[0];
		expect(link.getAttribute('href')).toBe('/shops/s1/orders/ORDER-1001');
		expect(screen.getByText('Receipt #1001')).toBeTruthy();
	});

	it('filters by status', async () => {
		render(Page, { props: { data: base } });
		await fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'voided' } });
		expect(screen.queryByText('Receipt #1001')).toBeNull();
		expect(screen.getByText('Receipt #1002')).toBeTruthy();
	});

	it('hides the payment column when no order reports one', () => {
		render(Page, { props: { data: base } });
		expect(screen.queryByRole('columnheader', { name: 'Payment' })).toBeNull();
	});

	it('shows an empty state', () => {
		render(Page, { props: { data: { ...base, orders: [], summary: [] } } });
		expect(screen.getByRole('heading', { name: 'No orders yet' })).toBeTruthy();
	});

it('shows a failure as an alert', () => {
		render(Page, { props: { data: { ...base, freshness: null, orders: [], summary: [], failure: 'Platform is down' } } });
		expect(screen.getByRole('alert').textContent).toContain('Platform is down');
	});

	it('shows offline state when freshness is last-synced', () => {
		render(Page, { props: { data: { ...base, freshness: { status: 'last-synced' as const, asOf: '2026-12-12T08:00:00Z', lastSeenAt: '2026-12-12T07:59:00Z' } } } });
		expect(screen.getByText('Last synced')).toBeTruthy();
	});

	it('shows MFA required message when code is mfa_required', () => {
		render(Page, { props: { data: { ...base, freshness: null, orders: [], summary: [], code: 'mfa_required' } } });
		expect(screen.getByText('Sign in with your authenticator')).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Finish account setup' })).toBeTruthy();
	});

	it('shows the data freshness label', () => {
		render(Page, { props: { data: base } });
		const header = screen.getByRole('heading', { name: 'Orders' }).parentElement!;
		expect(header.textContent).toContain('Data as of');
		expect(header.textContent).toContain('POS last seen');
		const timeElements = header.querySelectorAll('time');
		expect(timeElements.length).toBeGreaterThanOrEqual(2);
		expect(timeElements[0].getAttribute('datetime')).toBe('2026-12-12T10:00:00Z');
		expect(timeElements[1].getAttribute('datetime')).toBe('2026-12-12T09:59:00Z');
	});
});
