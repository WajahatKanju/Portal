/**
 * The product list each till reports to Platform, turned into what the Products
 * pages show. One product here is one SKU: that is how a till prices, costs and
 * counts, so it is the only honest unit to show and to change.
 * Pure: no fetch, no Svelte.
 */
import { DEFAULT_LOW_AT, type Product } from './model';

export interface FeedItem {
	product_id: string;
	name: string;
	brand?: string;
	category?: string;
	sku: string;
	location?: string;
	variant?: string;
	cost_minor: number;
	/** -1 when the till has no price. */
	price_minor: number;
	on_hand: number;
	available: number;
	low?: boolean;
	reorder_at?: number;
	status?: string;
}

export interface ShopFeed {
	shopId: string;
	items: FeedItem[];
	/** When the till last sent this list, or null if it never has. */
	reportedAt: string | null;
}

/** Where to send an order for one SKU in one shop. */
export interface Ref {
	productId: string;
	location: string;
}

export type Refs = Map<string, Map<string, Ref>>;

const finite = (n: unknown, fallback = 0) => (typeof n === 'number' && Number.isFinite(n) ? n : fallback);

export function readFeed(shopId: string, body: unknown): ShopFeed {
	const raw = (body ?? {}) as { items?: unknown; reported_at?: unknown };
	const items: FeedItem[] = [];
	for (const entry of Array.isArray(raw.items) ? raw.items : []) {
		const it = (entry ?? {}) as Partial<FeedItem>;
		if (typeof it.sku !== 'string' || !it.sku || typeof it.name !== 'string') continue;
		items.push({
			product_id: typeof it.product_id === 'string' ? it.product_id : '',
			name: it.name,
			brand: typeof it.brand === 'string' ? it.brand : undefined,
			category: typeof it.category === 'string' ? it.category : undefined,
			sku: it.sku,
			location: typeof it.location === 'string' ? it.location : undefined,
			variant: typeof it.variant === 'string' ? it.variant : undefined,
			cost_minor: finite(it.cost_minor),
			price_minor: finite(it.price_minor, -1),
			on_hand: finite(it.on_hand),
			available: finite(it.available),
			low: it.low === true,
			reorder_at: finite(it.reorder_at),
			status: typeof it.status === 'string' ? it.status : undefined
		});
	}
	return { shopId, items, reportedAt: typeof raw.reported_at === 'string' ? raw.reported_at : null };
}

/** The warning level the page shows: the till's own when it is low, otherwise one that agrees with "not low". */
const warnAt = (it: FeedItem) =>
	it.low ? (it.reorder_at ?? DEFAULT_LOW_AT) : it.available > 0 ? Math.min(DEFAULT_LOW_AT, it.available - 1) : 0;

/** Merges every shop's list: the same SKU in two shops is one product with two shelves. */
export function toProducts(feeds: readonly ShopFeed[]): { products: Product[]; refs: Refs } {
	const bySku = new Map<string, Product>();
	const refs: Refs = new Map();
	for (const feed of feeds) {
		for (const it of feed.items) {
			let p = bySku.get(it.sku);
			if (!p) {
				p = {
					id: it.sku,
					name: it.name,
					category: it.category || undefined,
					code: it.sku,
					sku: it.sku,
					priceMinor: it.price_minor >= 0 ? it.price_minor : undefined,
					costMinor: it.cost_minor,
					lowAt: warnAt(it),
					stock: []
				};
				bySku.set(it.sku, p);
			}
			p.stock.push({ shopId: feed.shopId, onShelf: it.on_hand, setAside: Math.max(0, it.on_hand - it.available) });
			let shops = refs.get(it.sku);
			if (!shops) refs.set(it.sku, (shops = new Map()));
			shops.set(feed.shopId, { productId: it.product_id, location: it.location || 'shop-1' });
		}
	}
	return { products: [...bySku.values()].sort((a, b) => a.name.localeCompare(b.name)), refs };
}
