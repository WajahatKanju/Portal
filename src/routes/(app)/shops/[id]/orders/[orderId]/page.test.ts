import { within } from '@testing-library/dom';
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const base = {
	owner: null,
	shopId: 's1',
	shop: { id: 's1', name: 'Main Branch', status: 'active', main: true },
	failure: null as string | null,
	code: null as string | null,
	freshness: { status: 'live' as const, asOf: '2026-12-12T10:00:00Z', lastSeenAt: '2026-12-12T09:59:00Z' },
	orderId: 'ORDER-1001'
};

const order = {
	orderId: 'ORDER-1001', shopId: 's1', currency: 'PKR', totalMinor: '145000',
	occurredAt: '2026-12-12T09:00:00Z', status: 'settled' as const, customer: 'Walk-in', paymentMethod: 'cash',
	lines: [
		{ sku: 'TEE-RED', name: 'Red tee', quantity: 2, unitPriceMinor: '50000' },
		{ sku: 'CAP-BLK', name: 'Black cap', quantity: 1, unitPriceMinor: '45000' }
	]
};

describe('order detail page', () => {
	it('shows the total and each line with its line total', () => {
		render(Page, { props: { data: { ...base, order } } });
		expect(screen.getByText('PKR 1,450.00')).toBeTruthy();
		expect(screen.getByText('PKR 1,000.00')).toBeTruthy();
		expect(within(screen.getByRole('row', { name: /Black cap/ })).getAllByText('PKR 450.00')).toHaveLength(2);
		expect(screen.getByText('cash')).toBeTruthy();
	});

	it('says so when the POS sent no item details', () => {
		render(Page, { props: { data: { ...base, order: { ...order, lines: [] } } } });
		expect(screen.getByText('The POS did not send item details for this order.')).toBeTruthy();
	});

	it('explains an order that is not in the recent feed', () => {
		render(Page, { props: { data: { ...base, order: null } } });
		expect(screen.getByRole('heading', { name: 'This order is not in the recent feed' })).toBeTruthy();
	});

	it('shows a failure as an alert', () => {
		render(Page, { props: { data: { ...base, freshness: null, order: null, failure: 'Sign in again.' } } });
		expect(screen.getByRole('alert').textContent).toContain('Sign in again.');
	});

	it('shows the data freshness label', () => {
		render(Page, { props: { data: { ...base, order } } });
		const header = screen.getByRole('heading', { name: 'Order ORDER-1001' }).parentElement!;
		expect(header.textContent).toContain('Data as of');
		expect(header.textContent).toContain('POS last seen');
		const timeElements = header.querySelectorAll('time');
		expect(timeElements.length).toBeGreaterThanOrEqual(2);
		expect(timeElements[0].getAttribute('datetime')).toBe('2026-12-12T10:00:00Z');
		expect(timeElements[1].getAttribute('datetime')).toBe('2026-12-12T09:59:00Z');
	});

	it('shows offline state when freshness is last-synced', () => {
		render(Page, { props: { data: { ...base, freshness: { status: 'last-synced' as const, asOf: '2026-12-12T08:00:00Z', lastSeenAt: '2026-12-12T07:59:00Z' }, order } } });
		expect(screen.getByText('Last synced')).toBeTruthy();
	});

	it('shows MFA required message when code is mfa_required', () => {
		render(Page, { props: { data: { ...base, freshness: null, order: null, code: 'mfa_required' } } });
		expect(screen.getByText('Sign in with your authenticator')).toBeTruthy();
		expect(screen.getByRole('link', { name: 'Finish account setup' })).toBeTruthy();
	});
});
