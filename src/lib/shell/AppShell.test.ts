import { render, screen, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';

let pathname = '/reports';
let search = '';
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return new URL(`http://portal.test${pathname}${search}`);
		},
		get params() {
			return {};
		},
		data: {}
	}
}));
vi.mock('$app/navigation', () => ({ afterNavigate: () => {} }));

import AppShell from './AppShell.svelte';

const branches = [
	{ id: 'b1', name: 'Model Town (Main)', main: true, status: 'active' },
	{ id: 'b2', name: 'Gulberg Branch', main: false, status: 'active' },
	{ id: 'b3', name: 'DHA Phase 5', main: false, status: 'suspended' }
];
const menu = [
	{ href: '/reports', label: 'Overview', icon: 'chart' as const },
	{ href: '/shops', label: 'Branches', icon: 'shop' as const },
	{ href: '/inventory', label: 'Products', icon: 'box' as const },
	{ href: '/messages', label: 'Messages', icon: 'chat' as const },
	{ href: '/create-storefront', label: 'Add branch', icon: 'plus' as const },
	{ href: '/account', label: 'Account', icon: 'person' as const }
];
const children = createRawSnippet(() => ({ render: () => '<p>page body</p>' }));
const show = (over: Partial<{ canMoney: boolean; branches: typeof branches }> = {}) =>
	render(AppShell, { props: { who: 'Owner', business: 'Al-Noor Supermarkets', branches, menu, canMoney: true, signingOut: false, onlogout: () => {}, children, ...over } });

describe('app shell', () => {
	it('starts on all branches, with the business and every main section in the sidebar', () => {
		pathname = '/reports';
		show();
		const side = screen.getByRole('complementary', { name: 'Business' });
		expect(within(side).getByText('Al-Noor Supermarkets', { selector: 'p' })).toBeTruthy();
		expect(side.querySelector('.scope summary strong')?.textContent).toBe('All branches');
		for (const label of ['Overview', 'Branches', 'Products', 'Messages', 'Add branch', 'Account']) expect(within(side).getByRole('link', { name: new RegExp(label) })).toBeTruthy();
		expect(within(side).queryByRole('navigation', { name: /sections/ })).toBeNull();
	});

	it('lists every branch to switch to, each keeping you on the same section', () => {
		pathname = '/shops/b1/sales';
		search = '?p=30d';
		show();
		const side = screen.getByRole('complementary', { name: 'Business' });
		const gulberg = within(side).getByRole('link', { name: /Gulberg Branch/ });
		expect(gulberg.getAttribute('href')).toBe('/shops/b2/sales?p=30d');
		expect(within(side).getByRole('link', { name: /All branches/ }).getAttribute('href')).toBe('/reports?p=30d');
		search = '';
	});

	it('shows the current branch\'s own sections, and hides money ones without access', () => {
		pathname = '/shops/b2/counters';
		const { unmount } = show();
		let nav = within(screen.getByRole('complementary', { name: 'Business' })).getByRole('navigation', { name: 'Gulberg Branch sections' });
		expect(within(nav).getByRole('link', { name: /Counters/ }).getAttribute('aria-current')).toBe('page');
		expect(within(nav).getByRole('link', { name: /Expenses/ })).toBeTruthy();
		unmount();
		show({ canMoney: false });
		nav = within(screen.getByRole('complementary', { name: 'Business' })).getByRole('navigation', { name: 'Gulberg Branch sections' });
		expect(within(nav).queryByRole('link', { name: /Expenses/ })).toBeNull();
		expect(within(nav).queryByRole('link', { name: /Money/ })).toBeNull();
	});

	it('flags a branch that is not active', () => {
		pathname = '/reports';
		show();
		expect(screen.getAllByText(/suspended/).length).toBeGreaterThan(0);
	});

	it('puts the first four sections in the phone tab bar and the rest behind More', () => {
		pathname = '/reports';
		show();
		const bar = screen.getAllByRole('navigation', { name: 'Main' }).find((n) => n.classList.contains('tabbar'))!;
		expect(within(bar).getAllByRole('link').map((a) => a.textContent?.trim())).toEqual(['Overview', 'Branches', 'Products', 'Messages']);
		expect(within(bar).getByRole('button', { name: /More/ })).toBeTruthy();
	});

	it('renders the page inside it', () => {
		show();
		expect(screen.getByText('page body')).toBeTruthy();
	});
});
