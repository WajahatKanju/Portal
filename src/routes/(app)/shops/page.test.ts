import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

const base = { owner: null, businessName: 'Store', failure: null, statuses: {}, statusNote: null };

describe('shops page', () => {
	it('lists each shop with its status', () => {
		render(Page, {
			props: { data: { ...base, shops: [{ id: 'm', name: 'Main Branch', status: 'active', main: true }] } }
		});
		expect(screen.getByRole('article', { name: 'Main Branch' }).textContent).toContain('active');
		expect(screen.getByText('Main branch')).toBeTruthy();
	});

	it('shows POS last seen when Sync answered', () => {
		render(Page, {
			props: {
				data: {
					...base,
					shops: [{ id: 'm', name: 'Main Branch', status: 'active', main: true }],
					statuses: {
						m: { lastSeenAt: '2026-12-12T09:59:00Z', asOf: '2026-12-12T10:00:00Z', feedStatus: 'live', unavailable: false }
					}
				}
			}
		});
		const card = screen.getByRole('article', { name: 'Main Branch' });
		expect(card.textContent).toContain('POS last seen');
		expect(card.textContent).toContain('Live');
	});

	it('says a shop has no POS data yet', () => {
		render(Page, {
			props: {
				data: {
					...base,
					shops: [{ id: 'm', name: 'Main Branch', status: 'active', main: true }],
					statuses: { m: { lastSeenAt: null, asOf: null, feedStatus: 'last-synced', unavailable: false } }
				}
			}
		});
		expect(screen.getByText('No POS data yet')).toBeTruthy();
	});

	it('shows the empty state', () => {
		render(Page, { props: { data: { ...base, shops: [] } } });
		expect(screen.getByRole('heading', { name: 'No branches yet' })).toBeTruthy();
	});

	it('shows a failure as an alert, not as an empty list', () => {
		render(Page, { props: { data: { ...base, shops: [], failure: 'Platform is down' } } });
		expect(screen.getByRole('alert').textContent).toContain('Platform is down');
		expect(screen.queryByText('No branches yet')).toBeNull();
	});
});
