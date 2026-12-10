import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const base = { owner: null, businessName: 'Store', failure: null };

describe('shops page', () => {
	it('lists each shop with its status', () => {
		render(Page, {
			props: { data: { ...base, shops: [{ id: 'm', name: 'Main Branch', status: 'active', main: true }] } }
		});
		expect(screen.getByRole('article', { name: 'Main Branch' }).textContent).toContain('active');
		expect(screen.getByText('Main shop')).toBeTruthy();
	});

	it('shows the empty state', () => {
		render(Page, { props: { data: { ...base, shops: [] } } });
		expect(screen.getByRole('heading', { name: 'No shops yet' })).toBeTruthy();
	});

	it('shows a failure as an alert, not as an empty list', () => {
		render(Page, { props: { data: { ...base, shops: [], failure: 'Platform is down' } } });
		expect(screen.getByRole('alert').textContent).toContain('Platform is down');
		expect(screen.queryByText('No shops yet')).toBeNull();
	});
});
