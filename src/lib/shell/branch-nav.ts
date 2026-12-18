/**
 * Where you are in the business, and how to move between branches without losing your place.
 * Pure: the shell passes the current pathname.
 */
export interface BranchTab { slug: string; label: string; money?: boolean; hint: string }

/** A branch's sections, in the order an owner reaches for them. `money` ones need money.view. */
export const branchTabs: BranchTab[] = [
	{ slug: 'overview', label: 'Overview', hint: 'The day at a glance' },
	{ slug: 'sales', label: 'Sales', hint: 'When and how it sold' },
	{ slug: 'counters', label: 'Counters', hint: 'Each till and cashier' },
	{ slug: 'products', label: 'Products', hint: 'What sold, variants' },
	{ slug: 'stock', label: 'Stock', hint: 'Shelves and running low' },
	{ slug: 'expenses', label: 'Expenses', money: true, hint: 'Where money goes' },
	{ slug: 'money', label: 'Money', money: true, hint: 'Cash, bank, wallets' },
	{ slug: 'orders', label: 'Orders', hint: 'Every receipt' },
	{ slug: 'control', label: 'Control', hint: 'Prices, policies, tills' },
	{ slug: '', label: 'Setup', hint: 'Link a till' }
];

export const tabsFor = (canMoney: boolean) => branchTabs.filter((t) => canMoney || !t.money);

export interface Scope {
	/** null means "all branches". */
	branchId: string | null;
	/** The branch section you are on ('sales', 'stock', ...; '' for Setup), or null. */
	tab: string | null;
}

export function scopeOf(pathname: string): Scope {
	const m = /^\/shops\/([^/]+)(?:\/([^/]+))?/.exec(pathname);
	if (!m) return { branchId: null, tab: null };
	const raw = m[2] ?? '';
	// The old Stock route redirects to Products; the live Stock tab is /stock.
	return { branchId: decodeURIComponent(m[1]), tab: raw === 'inventory' ? 'stock' : raw };
}

/** The same section of another branch; from anywhere else, that branch's overview. */
export function switchHref(pathname: string, search: string, branchId: string): string {
	const here = scopeOf(pathname);
	const tab = here.branchId && here.tab ? here.tab : 'overview';
	const keep = new URLSearchParams(search).get('p');
	return `/shops/${encodeURIComponent(branchId)}/${tab}${keep && tab !== 'stock' ? `?p=${encodeURIComponent(keep)}` : ''}`;
}

export const allBranchesHref = (search: string) => {
	const keep = new URLSearchParams(search).get('p');
	return `/reports${keep ? `?p=${encodeURIComponent(keep)}` : ''}`;
};

/** "Model Town (Main)" -> "MT". For round avatars. */
export function initials(name: string): string {
	const words = name.replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean);
	return ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}
