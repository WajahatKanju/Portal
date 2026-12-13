/**
 * Live freshness for every shop in the owner's list.
 *
 * The list itself comes from Platform (names and status). Last-seen and
 * "data as of" live in Sync, behind the same per-shop monitor authorization the
 * shop pages already use. This module asks for each shop in parallel but
 * bounded, with a short timeout, so a directory load stays fast and one quiet
 * shop cannot hold up the others.
 *
 * It is deliberately separate from `loadShopList`: the shop detail pages do
 * their own single read and must not pay for the whole directory.
 */
import type { TenantShop } from '../iam/platform';
import type { ShopData } from './portal-data';
import { shopDataFor } from './server-access';

export interface ShopLiveStatus {
	lastSeenAt: string | null;
	asOf: string | null;
	feedStatus: ShopData['status'] | null;
	/** True when the live read did not answer; the shop card can say so. */
	unavailable: boolean;
}

export interface ShopStatuses {
	byShop: Record<string, ShopLiveStatus>;
	/** Set when status could not be asked for at all (for example, no MFA). */
	note: string | null;
}

const DEFAULT_TIMEOUT_MS = 1_500;
const DEFAULT_CONCURRENCY = 4;

export interface ShopStatusOptions {
	timeoutMs?: number;
	concurrency?: number;
}

type LoaderEvent = { locals: App.Locals; request: Request };

const unavailableStatus = (): ShopLiveStatus => ({
	lastSeenAt: null,
	asOf: null,
	feedStatus: null,
	unavailable: true
});

/**
 * Runs `fn` over `items` with at most `limit` in flight. Keeps input order so
 * callers can zip the result back onto the shops.
 */
async function mapLimit<T, R>(
	items: readonly T[],
	limit: number,
	fn: (item: T) => Promise<R>
): Promise<R[]> {
	const out = new Array<R>(items.length);
	let next = 0;
	const worker = async () => {
		for (;;) {
			const index = next++;
			if (index >= items.length) return;
			out[index] = await fn(items[index]);
		}
	};
	const workers = Array.from({ length: Math.min(Math.max(limit, 1), items.length) }, worker);
	await Promise.all(workers);
	return out;
}

export async function loadShopStatuses(
	event: LoaderEvent,
	shops: readonly TenantShop[],
	options: ShopStatusOptions = {}
): Promise<ShopStatuses> {
	const owner = event.locals.owner;
	if (!owner) return { byShop: {}, note: 'Sign in again.' };
	if (owner.assurance !== 'mfa') {
		return { byShop: {}, note: 'Sign in with your authenticator to see live status.' };
	}
	if (shops.length === 0) return { byShop: {}, note: null };

	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY;
	const results = await mapLimit(shops, concurrency, async (shop) => {
		try {
			const result = await shopDataFor(event, shop.id, timeoutMs);
			if (!result.ok) return unavailableStatus();
			const data = result.value.data;
			return {
				lastSeenAt: data.lastSeenAt,
				asOf: data.asOf,
				feedStatus: data.status,
				unavailable: false
			} satisfies ShopLiveStatus;
		} catch {
			// One bad shop must not fail the directory.
			return unavailableStatus();
		}
	});

	return {
		byShop: Object.fromEntries(shops.map((shop, index) => [shop.id, results[index]])),
		note: null
	};
}
