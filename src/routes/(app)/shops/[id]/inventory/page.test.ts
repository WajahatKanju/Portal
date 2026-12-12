import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const base = {
	owner: null,
	shopId: 's1',
	shop: { id: 's1', name: 'Main Branch', status: 'active', main: true },
	failure: null as string | null,
	code: null as string | null,
	freshness: { status: 'live' as const, asOf: '2026-12-12T10:00:00Z', lastSeenAt: '2026-12-12T09:59:00Z' },
	inventory: [
		{ sku: 'TEE-RED', name: 'Red tee', location: 'shop-1', onHand: '40', reserved: '0', available: '40', updatedAt: null, lowStock: false },
		{ sku: 'CAP-BLK', name: 'Black cap', location: 'shop-1', onHand: '3', reserved: '1', available: '2', updatedAt: null, lowStock: true }
	]
};

describe('inventory page', () => {
	it('lists stock and flags low items', () => {
		render(Page, { props: { data: base } });
		expect(screen.getByText('Red tee')).toBeTruthy();
		expect(screen.getByText('Low')).toBeTruthy();
	});

	it('filters by search text', async () => {
		render(Page, { props: { data: base } });
		await fireEvent.input(screen.getByLabelText('Search products'), { target: { value: 'cap' } });
		expect(screen.queryByText('Red tee')).toBeNull();
		expect(screen.getByText('Black cap')).toBeTruthy();
	});

	it('shows an empty state, not an empty table', () => {
		render(Page, { props: { data: { ...base, inventory: [] } } });
		expect(screen.getByRole('heading', { name: 'No stock reported yet' })).toBeTruthy();
		expect(screen.queryByRole('table')).toBeNull();
	});

	it('shows a failure as an alert and no table', () => {
		render(Page, { props: { data: { ...base, freshness: null, inventory: [], failure: 'Live data did not answer in time.' } } });
		expect(screen.getByRole('alert').textContent).toContain('did not answer');
		expect(screen.queryByRole('table')).toBeNull();
	});

	it('points to account setup when MFA is missing', () => {
		render(Page, { props: { data: { ...base, freshness: null, inventory: [], failure: 'Needs authenticator.', code: 'mfa_required' } } });
		expect(screen.getByRole('link', { name: 'Finish account setup' })).toBeTruthy();
	});
});
