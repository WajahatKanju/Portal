import type { ShopData } from '../shop/portal-data';

/**
 * Cost, profit, expenses and treasury are "money.view" data (see lib/access.ts).
 * A person without it gets them removed on the server, before anything is sent to the
 * browser, so hiding a tab is never the only protection.
 */
export function redactForRole(feed: ShopData, canSeeMoney: boolean): ShopData {
	if (canSeeMoney) return feed;
	return {
		...feed,
		expenses: [],
		treasury: null,
		catalog: feed.catalog.map((c) => ({ ...c, costMinor: '0' }))
	};
}
