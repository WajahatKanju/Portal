/**
 * Where the product pages get and save their data.
 *
 * Reading: Platform keeps the product list each till last reported (price, cost,
 * stock). Saving: a change becomes signed orders that Platform relays to the
 * till; the page says "sent" and the new numbers appear when the till answers.
 * Both go through the owner's own session, so only their shops are ever touched.
 */
import { can } from '../access';
import type { Owner } from '../auth/types';
import { Refused } from './changes';
import type { Product, Shop } from './model';
import { sampleProducts, shops } from './sample';
import { getEdgeUrl } from '../iam/runtime';
import { loadShopList } from '../shop/list';
import { issueControl, type Result } from '../shop/control';
import { readFeed, toProducts, type Refs, type ShopFeed } from './feed';
import { ordersFor, type Mode, type Order } from './orders';

export interface Catalog {
	shops: Shop[];
	products: Product[];
	/** True while the pages show example products, so they can say so. */
	sample: boolean;
	/** When each shop's till last sent its list. Missing means it never has. */
	asOf?: Record<string, string | null>;
	/** Why the list could not be loaded, in plain words. */
	failure?: string | null;
}

const stores = new Map<string, Product[]>();

function storeFor(person: Owner): Product[] {
	let products = stores.get(person.tenantId);
	if (!products) stores.set(person.tenantId, (products = sampleProducts()));
	return products;
}

function withoutCost({ costMinor: _hidden, variants, ...rest }: Product): Product {
	return { ...rest, variants: variants?.map(({ costMinor: _also, ...variant }) => variant) };
}

export async function loadCatalog(person: Owner | null): Promise<Catalog> {
	if (!person || !can(person, 'products.view')) return { shops: [], products: [], sample: false };
	const copy = structuredClone(storeFor(person));
	// Cost is removed here, on the server, so it never reaches someone who may not see it.
	return { shops, products: can(person, 'money.view') ? copy : copy.map(withoutCost), sample: true };
}

type EventWithOwner = { locals: App.Locals; request: Request };

interface Loaded {
	owner: Owner;
	cookie: string;
	edge: string;
	shops: Shop[];
	feeds: ShopFeed[];
	failure: string | null;
}

async function fetchFeed(shopId: string, cookie: string, edge: string): Promise<{ feed: ShopFeed; failure: string | null }> {
	try {
		const res = await fetch(`${edge.replace(/\/+$/, '')}/v1/shops/${encodeURIComponent(shopId)}/catalog`, {
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(10_000)
		});
		if (res.status === 401) return { feed: { shopId, items: [], reportedAt: null }, failure: 'Your session ended. Sign in again.' };
		if (!res.ok) return { feed: { shopId, items: [], reportedAt: null }, failure: 'We couldn’t load the products just now.' };
		return { feed: readFeed(shopId, await res.json().catch(() => null)), failure: null };
	} catch {
		return { feed: { shopId, items: [], reportedAt: null }, failure: 'We couldn’t reach the server just now. Try again in a moment.' };
	}
}

async function load(event: EventWithOwner): Promise<Loaded | null> {
	const owner = event.locals.owner;
	if (!owner || !can(owner, 'products.view')) return null;
	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const list = await loadShopList(owner, cookie, edge);
	const known = list.shops.map((s) => ({ id: s.id, name: s.name }));
	if (list.failure) return { owner, cookie, edge, shops: [], feeds: [], failure: list.failure };
	const results = await Promise.all(known.map((s) => fetchFeed(s.id, cookie, edge)));
	return { owner, cookie, edge, shops: known, feeds: results.map((r) => r.feed), failure: results.find((r) => r.failure)?.failure ?? null };
}

const withoutCostOf = (person: Owner, products: Product[]) => (can(person, 'money.view') ? products : products.map(withoutCost));

export async function loadCatalogFromMonitor(event: EventWithOwner): Promise<Catalog> {
	const loaded = await load(event);
	if (!loaded) return { shops: [], products: [], sample: false, failure: null };
	const { products } = toProducts(loaded.feeds);
	return {
		shops: loaded.shops,
		products: withoutCostOf(loaded.owner, products),
		sample: false,
		asOf: Object.fromEntries(loaded.feeds.map((f) => [f.shopId, f.reportedAt])),
		failure: loaded.failure
	};
}

function allowed(person: Owner | null): Owner {
	if (!person || !can(person, 'products.edit')) throw new Refused('You don’t have permission to change products.');
	return person;
}

export interface Sent {
	/** Plain-words lines, one per order sent. */
	lines: string[];
}

async function send(loaded: Loaded, orders: Order[]): Promise<Sent> {
	const tenantId = loaded.owner.tenantId;
	const lines: string[] = [];
	// In order, and stopping at the first refusal, so a later order never runs without an earlier one.
	for (const order of orders) {
		const result: Result<unknown> = await issueControl(
			order.shopId,
			tenantId,
			{
				kind: order.kind,
				payload: '',
				body: order.payload,
				important: false,
				expiresInHours: 72,
				key: crypto.randomUUID(),
				target: '',
				everywhere: false
			},
			loaded.cookie,
			loaded.edge
		);
		if (!result.ok) {
			const sent = lines.length ? ` ${lines.length} of ${orders.length} were already sent.` : '';
			throw new Refused(`${result.message}${sent}`);
		}
		const shop = loaded.shops.find((s) => s.id === order.shopId)?.name ?? 'your shop';
		lines.push(`${order.summary} → ${shop}`);
	}
	return { lines };
}

/** Finds a product, lets `change` edit a copy (which checks it), and sends what really changed. */
export async function changeProduct(
	event: EventWithOwner,
	id: string,
	mode: Mode,
	change: (p: Product) => void,
	options: { shopId?: string; reason?: string } = {}
): Promise<Sent> {
	allowed(event.locals.owner);
	const loaded = await load(event);
	if (!loaded) throw new Refused('Sign in to change products.');
	const { products, refs } = toProducts(loaded.feeds);
	const before = products.find((p) => p.id === id);
	if (!before) throw new Refused('We couldn’t find that product.');
	const after = structuredClone(before);
	change(after);
	if (after.stock.some((s) => !loaded.shops.some((shop) => shop.id === s.shopId))) throw new Refused('Choose one of your shops.');
	const orders = ordersFor(before, after, refs, mode, options.shopId ?? '', options.reason ?? '');
	if (orders.length === 0) throw new Refused('Nothing changed.');
	return send(loaded, orders);
}

export interface NewProduct {
	shopId: string;
	name: string;
	brand: string;
	category: string;
	sku: string;
	costMinor: number;
	priceMinor: number;
	quantity: number;
}

/** One order that makes the till create the product, price it, stock it and publish it. */
export async function createProduct(event: EventWithOwner, input: NewProduct): Promise<Sent> {
	allowed(event.locals.owner);
	const loaded = await load(event);
	if (!loaded) throw new Refused('Sign in to add products.');
	if (!loaded.shops.some((s) => s.id === input.shopId)) throw new Refused('Choose one of your shops.');
	const known = toProducts(loaded.feeds).refs.get(input.sku)?.get(input.shopId);
	if (known) throw new Refused('That shop already has a product with this code. Open it from the list to change it.');
	const feed = loaded.feeds.find((f) => f.shopId === input.shopId);
	const location = feed?.items.find((i) => i.location)?.location;
	return send(loaded, [
		{
			shopId: input.shopId,
			kind: 'catalog.quick_add_product',
			payload: {
				name: input.name,
				brand: input.brand,
				category: input.category,
				sku: input.sku,
				cost_minor: input.costMinor,
				price_minor: input.priceMinor,
				quantity: input.quantity,
				...(location ? { location } : {})
			},
			summary: `Add “${input.name}”`
		}
	]);
}

export type { Refs };
