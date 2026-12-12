/**
 * Shared server loader for the read-only shop views.
 *
 * Order matters: the owner's own shop list (Platform) is read first, and a shop
 * that is not in it is a 404 before Sync is touched. Sync and Platform still
 * decide access to live data (MFA, tenant); this only avoids asking about shops
 * that are plainly not the owner's.
 */
import { error } from '@sveltejs/kit';
import { getEdgeUrl } from '../iam/runtime';
import type { TenantShop } from '../iam/platform';
import { loadShopList } from './list';
import type { ShopData } from './portal-data';
import { shopDataFor } from './server-access';

export interface Freshness {
	status: ShopData['status'];
	asOf: string | null;
	lastSeenAt: string | null;
}

export interface ShopView {
	shopId: string;
	shop: TenantShop | null;
	feed: ShopData | null;
	/** Message to show in an alert, or null. */
	failure: string | null;
	/** Machine-readable reason (for example `mfa_required`), so the page can offer the next step. */
	code: string | null;
}

export async function loadShopView(
	event: { locals: App.Locals; request: Request },
	shopId: string
): Promise<ShopView> {
	const cookie = event.request.headers.get('cookie') ?? '';
	const list = await loadShopList(event.locals.owner, cookie, getEdgeUrl());
	const shop = list.shops.find((candidate) => candidate.id === shopId) ?? null;
	if (!shop && !list.failure) error(404, 'Shop not found');

	const result = await shopDataFor(event, shopId);
	if (!result.ok) return { shopId, shop, feed: null, failure: result.message, code: result.code };
	return { shopId, shop, feed: result.value.data, failure: list.failure, code: null };
}

export const freshnessOf = (feed: ShopData | null): Freshness | null =>
	feed ? { status: feed.status, asOf: feed.asOf, lastSeenAt: feed.lastSeenAt } : null;
