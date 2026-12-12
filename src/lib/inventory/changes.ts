/** Every way a product can change. Each takes a product and edits it, or explains why not. */
import { today, type Product, type ShopStock } from './model';

/** A mistake to show the person, in everyday words. */
export class Refused extends Error {}

export const MAX_COUNT = 1_000_000;
const MAX_PHOTO = 300_000;

export function wholeNumber(raw: string, what = 'How many'): number {
	const n = Number(raw.trim());
	if (!raw.trim() || !Number.isInteger(n) || n < 0 || n > MAX_COUNT) {
		throw new Refused(`${what}: enter a whole number, like 12.`);
	}
	return n;
}

/** "1,250.50" rupees to paisa. Empty means "not set". */
export function rupees(raw: string, what: string): number | undefined {
	const text = raw.replace(/,/g, '').trim();
	if (!text) return undefined;
	if (!/^\d{1,9}(\.\d{1,2})?$/.test(text)) throw new Refused(`${what}: enter an amount, like 250 or 249.50.`);
	return Math.round(Number(text) * 100);
}

export function name(raw: string, what = 'Name'): string {
	const text = raw.trim();
	if (!text || text.length > 80) throw new Refused(`${what}: please write between 1 and 80 letters.`);
	return text;
}

export function photo(raw: string): string {
	if (raw.length > MAX_PHOTO || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(raw)) {
		throw new Refused('That photo could not be used. Try another one.');
	}
	return raw;
}

function variantOf(product: Product, variantId: string) {
	if (!product.variants?.length) return undefined;
	const variant = product.variants.find((v) => v.id === variantId);
	if (!variant) throw new Refused('Choose which option this is for.');
	return variant;
}

/** The stock line for one shop (and option), created when the shop has none yet. */
function line(product: Product, shopId: string, variantId: string): ShopStock {
	const lines = variantOf(product, variantId)?.stock ?? product.stock;
	let found = lines.find((s) => s.shopId === shopId);
	if (!found) lines.push((found = { shopId, onShelf: 0, setAside: 0 }));
	return found;
}

const sameShelf = (product: Product, shopId: string, variantId: string) => (b: { shopId: string; variantId?: string }) =>
	b.shopId === shopId && (!product.variants?.length || b.variantId === variantId);

function record(product: Product, entry: Omit<NonNullable<Product['activity']>[number], 'at'>) {
	product.activity = [{ ...entry, at: new Date().toISOString() }, ...(product.activity ?? [])].slice(0, 50);
}

export interface Delivery {
	shopId: string;
	variantId: string;
	quantity: number;
	batchNumber: string;
	expiresOn: string;
}

export function receive(product: Product, d: Delivery): void {
	if (d.quantity < 1) throw new Refused('Enter how many arrived.');
	if (d.expiresOn && (!/^\d{4}-\d{2}-\d{2}$/.test(d.expiresOn) || Number.isNaN(Date.parse(d.expiresOn)))) {
		throw new Refused('Check the expiry date.');
	}
	if (d.expiresOn && d.expiresOn < today()) throw new Refused('That expiry date has already passed.');
	line(product, d.shopId, d.variantId).onShelf += d.quantity;
	if (d.batchNumber.trim() || d.expiresOn) {
		(product.batches ??= []).push({
			id: crypto.randomUUID(),
			shopId: d.shopId,
			variantId: product.variants?.length ? d.variantId : undefined,
			quantity: d.quantity,
			number: d.batchNumber.trim().slice(0, 30) || undefined,
			expiresOn: d.expiresOn || undefined
		});
	}
	record(product, { shopId: d.shopId, variantId: d.variantId || undefined, kind: 'delivery', quantity: d.quantity });
}

/** The shelf was counted and the number here was wrong. A reason is always kept. */
export function recount(product: Product, shopId: string, variantId: string, count: number, reason: string): void {
	if (!reason.trim()) throw new Refused('Choose why the number is changing.');
	line(product, shopId, variantId).onShelf = count;
	// Batches can never hold more than the shelf does. The oldest are assumed gone first.
	const shelf = (product.batches ?? [])
		.filter(sameShelf(product, shopId, variantId))
		.sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999'));
	let extra = shelf.reduce((n, b) => n + b.quantity, 0) - count;
	for (const batch of shelf) {
		const taken = Math.min(batch.quantity, Math.max(0, extra));
		batch.quantity -= taken;
		extra -= taken;
	}
	product.batches = product.batches?.filter((b) => b.quantity > 0);
	record(product, { shopId, variantId: variantId || undefined, kind: 'counted', quantity: count, note: reason.trim().slice(0, 80) });
}

/** Takes a whole batch off the shelf, for example because it expired. */
export function discard(product: Product, batchId: string): void {
	const batch = product.batches?.find((b) => b.id === batchId);
	if (!batch) throw new Refused('That batch is already gone.');
	const shelf = line(product, batch.shopId, batch.variantId ?? '');
	shelf.onShelf = Math.max(0, shelf.onShelf - batch.quantity);
	product.batches = product.batches!.filter((b) => b !== batch);
	record(product, { shopId: batch.shopId, variantId: batch.variantId, kind: 'removed', quantity: batch.quantity, note: batch.number });
}

export interface Details {
	name: string;
	category: string;
	unit: string;
	code: string;
	price: string;
	/** Left undefined when the person may not see money. */
	cost?: string;
	lowAt: string;
	photo: string;
}

export function edit(product: Product, d: Details): void {
	// Check everything first, so a bad field never leaves a half-saved product.
	const next: Partial<Product> = {
		name: name(d.name),
		category: d.category.trim().slice(0, 40) || undefined,
		unit: d.unit.trim().slice(0, 20) || undefined,
		code: d.code.trim().slice(0, 40) || undefined,
		priceMinor: rupees(d.price, 'Selling price'),
		lowAt: d.lowAt.trim() ? wholeNumber(d.lowAt, 'Warn me at') : undefined
	};
	if (d.cost !== undefined) next.costMinor = rupees(d.cost, 'You pay');
	if (d.photo) next.photo = photo(d.photo);
	Object.assign(product, next);
}

/** The first option takes over the stock the product already has, so nothing is lost. */
export function addOption(product: Product, label: string, price: string, currentName: string): void {
	const added = { id: crypto.randomUUID(), name: name(label, 'Option name'), priceMinor: rupees(price, 'Price'), stock: [] };
	if (!product.variants?.length) {
		const first = { id: crypto.randomUUID(), name: name(currentName, 'Name for what you have now'), stock: product.stock };
		product.variants = [first];
		product.stock = [];
		product.batches?.forEach((b) => (b.variantId = first.id));
	}
	if (product.variants.some((v) => v.name.toLowerCase() === added.name.toLowerCase())) {
		throw new Refused('You already have an option with that name.');
	}
	product.variants.push(added);
}
