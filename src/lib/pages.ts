/**
 * Every page in the portal, in one list.
 *
 * To add a page:
 *   1. create src/routes/(app)/<name>/+page.svelte   (or (public)/ if no sign-in is needed)
 *   2. add one entry here
 * Menus, sign-in protection and permissions all follow from the entry.
 *
 * A page also covers everything under its path, so /inventory covers /inventory/123.
 */
import type { Permission } from './access';

export type IconName = 'shop' | 'chart' | 'box' | 'chat' | 'plus' | 'person' | 'more';

export interface PageDef {
	path: string;
	label: string;
	/** Who the page is for. */
	audience: 'signedOut' | 'signedIn';
	/** Needed on top of being signed in. */
	permission?: Permission;
	/** Show it in the main menu, with this icon. Leave out for pages reached another way. */
	menu?: IconName;
}

/** Menu order is list order. */
export const pages: PageDef[] = [
	{ path: '/reports', label: 'Overview', audience: 'signedIn', permission: 'shops.view', menu: 'chart' },
	{ path: '/shops', label: 'Branches', audience: 'signedIn', permission: 'shops.view', menu: 'shop' },
	{ path: '/inventory', label: 'Products', audience: 'signedIn', permission: 'products.view', menu: 'box' },
	{ path: '/inventory/new', label: 'Add a product', audience: 'signedIn', permission: 'products.edit' },
	{ path: '/messages', label: 'Messages', audience: 'signedIn', permission: 'messages.send', menu: 'chat' },
	{ path: '/create-storefront', label: 'Add branch', audience: 'signedIn', permission: 'shops.manage', menu: 'plus' },
	{ path: '/account', label: 'Account', audience: 'signedIn', menu: 'person' },
	{ path: '/dashboard', label: 'Shop', audience: 'signedIn', permission: 'shops.view' },

	{ path: '/login', label: 'Sign in', audience: 'signedOut' },
	{ path: '/register', label: 'Create account', audience: 'signedOut' }
];

export const covers = (pathname: string, path: string) =>
	pathname === path || pathname.startsWith(`${path}/`);

/** The most specific entry wins, so /inventory/new can need more than /inventory. */
export const pageFor = (pathname: string) =>
	pages.filter((p) => covers(pathname, p.path)).sort((a, b) => b.path.length - a.path.length)[0] ?? null;

export const menuFor = (granted: readonly Permission[]) =>
	pages.filter((p) => p.menu && (!p.permission || granted.includes(p.permission)));
