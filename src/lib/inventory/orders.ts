/**
 * What a change on the Products pages means to a till: the orders to send.
 * The owner edits a product here; each real difference becomes one order that
 * the till carries out, in this order. Pure: it only compares and describes.
 */
import type { Product } from './model';
import type { Refs } from './feed';

export interface Order {
	shopId: string;
	kind: string;
	payload: Record<string, unknown>;
	/** Said back to the owner. */
	summary: string;
}

const shelfOf = (p: Product, shopId: string) => p.stock.find((s) => s.shopId === shopId)?.onShelf ?? 0;

export type Mode = 'edit' | 'delivery' | 'count';

/** Orders that turn `before` into `after`, for every shop the product is on (or just `only`). */
export function ordersFor(before: Product, after: Product, refs: Refs, mode: Mode, only = '', reason = ''): Order[] {
	const sku = before.id;
	const shops = refs.get(sku);
	if (!shops) return [];
	const out: Order[] = [];
	const wanted = [...shops.entries()].filter(([shopId]) => !only || shopId === only);
	if (mode === 'edit') {
		for (const [shopId, ref] of wanted) {
			if (after.priceMinor !== undefined && after.priceMinor !== before.priceMinor) {
				out.push({
					shopId,
					kind: 'pricing.set_base_price',
					payload: { sku, location: ref.location, unit_price_minor: after.priceMinor },
					summary: 'New selling price'
				});
			}
			if (after.costMinor !== undefined && after.costMinor !== before.costMinor) {
				out.push({ shopId, kind: 'catalog.update_sku_cost', payload: { code: sku, cost_minor: after.costMinor }, summary: 'New cost' });
			}
			if (after.lowAt !== undefined && after.lowAt !== before.lowAt) {
				out.push({
					shopId,
					kind: 'inventory.set_reorder_threshold',
					payload: { sku, location: ref.location, threshold: after.lowAt },
					summary: 'New warning level'
				});
			}
			const renamed = after.name !== before.name;
			const moved = (after.category ?? '') !== (before.category ?? '') && !!after.category;
			if ((renamed || moved) && ref.productId) {
				out.push({
					shopId,
					kind: 'catalog.update_product',
					payload: { product_id: ref.productId, ...(renamed ? { name: after.name } : {}), ...(moved ? { category_path: after.category } : {}) },
					summary: renamed ? 'New name' : 'New category'
				});
			}
		}
		return out;
	}
	for (const [shopId, ref] of wanted) {
		const was = shelfOf(before, shopId);
		const now = shelfOf(after, shopId);
		if (now === was) continue;
		if (mode === 'delivery' && now > was) {
			out.push({
				shopId,
				kind: 'inventory.restock',
				payload: { sku, location: ref.location, quantity: now - was, funding: 'none' },
				summary: `${now - was} delivered`
			});
		} else if (mode === 'count') {
			out.push({
				shopId,
				kind: 'inventory.set_stock_to',
				payload: { sku, location: ref.location, quantity: now, ...(reason ? { reason_note: reason } : {}) },
				summary: `Counted ${now}`
			});
		}
	}
	return out;
}
