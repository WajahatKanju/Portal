/**
 * Where the product pages get and save their data. To connect the real thing, change only this file.
 *
 * Today it keeps example products in memory, one copy per business, until the portal restarts.
 * Real shop data must keep the checks in lib/shop/server-access.ts (authenticator sign-in,
 * only the owner's own shops) for reading AND for saving.
 */
import { can } from '../access';
import type { Owner } from '../auth/types';
import { Refused } from './changes';
import type { Product, Shop } from './model';
import { sampleProducts, shops } from './sample';
import { shopDataFor } from '../shop/server-access';
import { getEdgeUrl } from '../iam/runtime';
import { loadShopList } from '../shop/list';

export interface Catalog {
	shops: Shop[];
	products: Product[];
	/** True while the pages show example products, so they can say so. */
	sample: boolean;
}

const MAX_PRODUCTS = 200;
const stores = new Map<string, Product[]>();

function storeFor(person: Owner): Product[] {
	let products = stores.get(person.tenantId);
	if (!products) stores.set(person.tenantId, (products = sampleProducts()));
	return products;
}

function withoutCost({ costMinor: _hidden, variants, ...rest }: Product): Product {
	return { ...rest, variants: variants?.map(({ costMinor: _also, ...variant }) => variant) };
}

function catalogItemToProduct(item: { id: string; name: string; sku: string; priceMinor: string; costMinor: string; category: string; picture: string; unit: string; lowAt: string; updatedAt: string }): Product {
	return {
		id: item.id,
		name: item.name,
		sku: item.sku,
		category: item.category,
		picture: item.picture,
		unit: item.unit,
		priceMinor: Number(item.priceMinor),
		costMinor: Number(item.costMinor),
		lowAt: Number(item.lowAt),
		stock: []
	};
}

export async function loadCatalog(person: Owner | null): Promise<Catalog> {
	if (!person || !can(person, 'products.view')) return { shops: [], products: [], sample: false };
	const copy = structuredClone(storeFor(person));
	// Cost is removed here, on the server, so it never reaches someone who may not see it.
	return { shops, products: can(person, 'money.view') ? copy : copy.map(withoutCost), sample: true };
}

type EventWithOwner = { locals: { owner: Owner | null }; request: Request };

export async function loadCatalogFromMonitor(event: EventWithOwner): Promise<Catalog> {
	const owner = event.locals.owner;
	if (!owner || !can(owner, 'products.view')) return { shops: [], products: [], sample: false };

	// Load shop list to find main shop
	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const list = await loadShopList(owner, cookie, edge);
	if (list.failure || list.shops.length === 0) {
		return { shops: [], products: [], sample: false };
	}
	const mainShop = list.shops[0];

	// Fetch shop data from monitor (includes catalog)
	const result = await shopDataFor(event as any, mainShop.id);
	if (!result.ok) {
		return { shops: [], products: [], sample: false };
	}

	const catalogProducts = result.value.data.catalog.map(catalogItemToProduct);
	const allShops = list.shops.map(s => ({ id: s.id, name: s.name }));
	return { shops: allShops, products: can(owner, 'money.view') ? catalogProducts : catalogProducts.map(withoutCost), sample: false };
}

function allowed(person: Owner | null): Owner {
	if (!person || !can(person, 'products.edit')) throw new Refused('You don\'t have permission to change products.');
	return person;
}

/** All or nothing: a refused change leaves the product as it was. */
export async function changeProduct(person: Owner | null, id: string, change: (p: Product) => void): Promise<void> {
	const products = storeFor(allowed(person));
	const index = products.findIndex((p) => p.id === id);
	if (index < 0) throw new Refused('We couldn\'t find that product.');
	const draft = structuredClone(products[index]);
	change(draft);
	if (draft.stock.some((s) => !shops.some((shop) => shop.id === s.shopId))) throw new Refused('Choose one of your shops.');
	if (draft.variants?.some((v) => v.stock.some((s) => !shops.some((shop) => shop.id === s.shopId)))) {
		throw new Refused('Choose one of your shops.');
	}
	products[index] = draft;
}

export async function createProduct(person: Owner | null, fill: (p: Product) => void): Promise<string> {
	const products = storeFor(allowed(person));
	if (products.length >= MAX_PRODUCTS) throw new Refused('The example list is full.');
	const product: Product = { id: `p-${crypto.randomUUID()}`, name: '', stock: [] };
	fill(product);
	products.unshift(product);
	return product.id;
}