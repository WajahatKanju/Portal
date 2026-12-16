import type { ShopData } from '../shop/portal-data';

export interface Branched { id: string; name: string; feed: ShopData }

/**
 * Several branches as one shop-shaped feed, so every report built for a branch also works for the
 * whole business. Orders and stock rows are tagged with their branch; products are matched by SKU,
 * the first branch's catalog entry wins.
 */
export function mergeFeeds(branches: readonly Branched[]): ShopData {
	const catalog = new Map<string, ShopData['catalog'][number]>();
	const merged: ShopData = {
		status: branches.every((b) => b.feed.status === 'live') ? 'live' : 'catching-up',
		orders: [], inventory: [], catalog: [], summary: [], notifications: [], expenses: [], treasury: null,
		lastSeenAt: null, asOf: null
	};
	let treasury: NonNullable<ShopData['treasury']> | null = null;
	for (const b of branches) {
		const f = b.feed;
		for (const o of f.orders) merged.orders.push({ ...o, shopId: b.id, orderId: `${b.id}:${o.orderId}`, terminalName: o.terminalName ? `${b.name} · ${o.terminalName}` : o.terminalName, terminalId: o.terminalId ? `${b.id}:${o.terminalId}` : o.terminalId });
		merged.inventory.push(...f.inventory.map((i) => ({ ...i, location: `${b.name} · ${i.location}` })));
		for (const c of f.catalog) if (!catalog.has(c.sku)) catalog.set(c.sku, c);
		merged.expenses.push(...f.expenses.map((e) => ({ ...e, id: `${b.id}:${e.id}` })));
		if (f.treasury) {
			treasury ??= { accounts: [], movements: [] };
			treasury.accounts.push(...f.treasury.accounts.map((a) => ({ ...a, id: `${b.id}:${a.id}`, name: `${b.name} · ${a.name}` })));
			treasury.movements.push(...f.treasury.movements.map((m) => ({ ...m, id: `${b.id}:${m.id}`, accountId: `${b.id}:${m.accountId}` })));
		}
		const seen = f.lastSeenAt ? Date.parse(f.lastSeenAt) : NaN;
		if (Number.isFinite(seen) && (!merged.lastSeenAt || seen > Date.parse(merged.lastSeenAt))) merged.lastSeenAt = f.lastSeenAt;
		const asOf = f.asOf ? Date.parse(f.asOf) : NaN;
		if (Number.isFinite(asOf) && (!merged.asOf || asOf > Date.parse(merged.asOf))) merged.asOf = f.asOf;
	}
	merged.catalog = [...catalog.values()];
	merged.treasury = treasury;
	return merged;
}
