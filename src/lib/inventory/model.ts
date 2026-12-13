/** What a product looks like to the pages. No fetching here. Money is in paisa (minor units). */
import { formatMoney } from '../shop/format';

export interface Shop {
	id: string;
	name: string;
}

export interface ShopStock {
	shopId: string;
	onShelf: number;
	/** Held back for orders that are not collected yet. */
	setAside: number;
}

export interface Activity {
	shopId: string;
	at: string;
	kind: 'sold' | 'delivery' | 'returned' | 'counted' | 'removed';
	/** For "counted" this is the new total; otherwise how many moved. */
	quantity: number;
	variantId?: string;
	note?: string;
}

/** One choice of a product, for example "Medium" or "1 litre". It has its own stock and price. */
export interface Variant {
	id: string;
	name: string;
	stock: ShopStock[];
	code?: string;
	priceMinor?: number;
	costMinor?: number;
}

/** One delivery of a product, tracked separately, usually because it has its own expiry date. */
export interface Batch {
	id: string;
	shopId: string;
	/** What is left of this batch. Stock totals come from `stock`, not from here. */
	quantity: number;
	number?: string;
	/** A calendar day, YYYY-MM-DD. */
	expiresOn?: string;
	variantId?: string;
}

export interface Product {
	id: string;
	name: string;
	/** Ignored when the product has variants: each variant then carries its own. */
	stock: ShopStock[];
	// Optional: pages simply leave out whatever is missing.
	/** A web address or a small embedded image. */
	photo?: string;
	variants?: Variant[];
	batches?: Batch[];
	/** Start warning this many days before a batch expires. */
	warnDays?: number;
	category?: string;
	picture?: string;
	unit?: string;
	code?: string;
	sku?: string;
	priceMinor?: number;
	costMinor?: number;
	/** At or below this many, the product is running low. */
	lowAt?: number;
	activity?: Activity[];
}

export type Level = 'ok' | 'low' | 'out';

export const DEFAULT_LOW_AT = 5;

export const levelLabel: Record<Level, string> = {
	ok: 'In stock',
	low: 'Running low',
	out: 'Sold out'
};

/** Every stock line, whether or not the product has variants. */
export const stockOf = (product: Product): ShopStock[] =>
	product.variants?.length ? product.variants.flatMap((v) => v.stock) : product.stock;

const sellable = (lines: ShopStock[], shopId: string) =>
	lines
		.filter((s) => !shopId || s.shopId === shopId)
		.reduce((sum, s) => sum + Math.max(0, s.onShelf - s.setAside), 0);

/** Stock that can be sold, in one shop or (with no shop) in all of them. */
export const available = (product: Product, shopId = ''): number => sellable(stockOf(product), shopId);

export const stockedIn = (product: Product, shopId = '') =>
	!shopId || stockOf(product).some((s) => s.shopId === shopId);

/** The worst shelf decides: one empty size or shop should not hide behind a full one. */
export function level(product: Product, shopId = ''): Level {
	const lowAt = product.lowAt ?? DEFAULT_LOW_AT;
	const amounts = stockOf(product)
		.filter((s) => !shopId || s.shopId === shopId)
		.map((s) => Math.max(0, s.onShelf - s.setAside));
	if (amounts.every((n) => n <= 0)) return 'out';
	return amounts.some((n) => n <= lowAt) ? 'low' : 'ok';
}

/** "Running low" alone is confusing when there is plenty elsewhere, so say where. */
export function levelText(product: Product, shopId = ''): string {
	const state = level(product, shopId);
	if (state !== 'low') return levelLabel[state];
	const lowAt = product.lowAt ?? DEFAULT_LOW_AT;
	if (product.variants?.length) {
		const all = product.variants.every((v) => sellable(v.stock, shopId) <= lowAt);
		return all ? levelLabel.low : 'Some options low';
	}
	if (shopId || product.stock.length < 2) return levelLabel.low;
	const short = product.stock.filter((s) => level(product, s.shopId) !== 'ok').length;
	return short === product.stock.length ? levelLabel.low : `Low in ${short} ${short === 1 ? 'shop' : 'shops'}`;
}

export function units(unit: string, n: number): string {
	if (n === 1 || unit === 'kg') return unit;
	if (unit === 'loaf') return 'loaves';
	return /(x|ch|s)$/.test(unit) ? `${unit}es` : `${unit}s`;
}

export type Freshness = 'good' | 'soon' | 'expired';

export const DEFAULT_WARN_DAYS = 30;

export const freshnessLabel: Record<Freshness, string> = {
	good: 'Good',
	soon: 'Expires soon',
	expired: 'Expired'
};

/** Today where the shop is, as YYYY-MM-DD. */
export const today = (now = new Date()) =>
	new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(now);

/** A product is still good on its expiry day itself. */
export function freshness(expiresOn: string, warnDays = DEFAULT_WARN_DAYS, day = today()): Freshness {
	const left = (Date.parse(expiresOn) - Date.parse(day)) / 86_400_000;
	return left < 0 ? 'expired' : left <= warnDays ? 'soon' : 'good';
}

/** The most urgent date among the batches still on the shelf. */
export function productFreshness(product: Product, shopId = '', day = today()): Freshness {
	const states = (product.batches ?? [])
		.filter((b) => b.quantity > 0 && b.expiresOn && (!shopId || b.shopId === shopId))
		.map((b) => freshness(b.expiresOn!, product.warnDays, day));
	return states.includes('expired') ? 'expired' : states.includes('soon') ? 'soon' : 'good';
}

export const prettyDay = (day: string) =>
	new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Each thing that is priced and counted on its own. */
const sellables = (p: Product) =>
	p.variants?.length
		? p.variants.map((v) => ({ priceMinor: v.priceMinor ?? p.priceMinor, stock: v.stock }))
		: [{ priceMinor: p.priceMinor, stock: p.stock }];

export interface Filter {
	query?: string;
	category?: string;
	level?: Level | '';
	/** Only products with something expired or expiring soon. */
	dated?: boolean;
	shopId?: string;
}

export function filterProducts(products: readonly Product[], f: Filter): Product[] {
	const q = (f.query ?? '').trim().toLowerCase();
	return products.filter(
		(p) =>
			stockedIn(p, f.shopId) &&
			(!f.category || p.category === f.category) &&
			(!f.level || level(p, f.shopId) === f.level) &&
			(!f.dated || productFreshness(p, f.shopId) !== 'good') &&
			(!q ||
				[p.name, p.code, ...(p.variants ?? []).flatMap((v) => [v.name, v.code])].some((t) =>
					(t ?? '').toLowerCase().includes(q)
				))
	);
}

/** Selling value of everything on hand, or null when prices are not known. */
export function stockValue(products: readonly Product[], shopId = ''): number | null {
	const priced = products.flatMap(sellables).filter((p) => p.priceMinor !== undefined);
	if (!priced.length) return null;
	return priced.reduce((sum, p) => sum + p.priceMinor! * sellable(p.stock, shopId), 0);
}

export const money = (minor: number, currency = 'PKR') =>
	formatMoney(String(minor), currency).replace(/^PKR /, 'Rs ').replace(/\.00$/, '');

export function ago(iso: string, now = Date.now()): string {
	const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
	if (minutes < 1) return 'Just now';
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
	const days = Math.round(hours / 24);
	return days === 1 ? 'Yesterday' : `${days} days ago`;
}
