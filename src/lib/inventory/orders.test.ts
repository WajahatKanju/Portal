import { describe, expect, it } from 'vitest';
import { toProducts, type FeedItem } from './feed';
import { ordersFor } from './orders';

const item = (over: Partial<FeedItem> = {}): FeedItem => ({
	product_id: 'p1', name: 'Tea', sku: 'T', location: 'shop-1', cost_minor: 300, price_minor: 500, on_hand: 10, available: 10, ...over
});
const world = () =>
	toProducts([
		{ shopId: 's1', reportedAt: null, items: [item()] },
		{ shopId: 's2', reportedAt: null, items: [item({ product_id: 'q1', location: 'shop-2', on_hand: 2, available: 2 })] }
	]);

describe('what a change means to a till', () => {
	it('sends a changed price to every shop that sells it, with that till’s own location', () => {
		const { products, refs } = world();
		const after = structuredClone(products[0]);
		after.priceMinor = 650;
		const orders = ordersFor(products[0], after, refs, 'edit');
		expect(orders.map((o) => [o.shopId, o.kind, o.payload])).toEqual([
			['s1', 'pricing.set_base_price', { sku: 'T', location: 'shop-1', unit_price_minor: 650 }],
			['s2', 'pricing.set_base_price', { sku: 'T', location: 'shop-2', unit_price_minor: 650 }]
		]);
	});

	it('sends only what changed: cost, warning level, name and category', () => {
		const { products, refs } = world();
		const after = structuredClone(products[0]);
		after.costMinor = 310;
		after.lowAt = 2;
		after.name = 'Tea Deluxe';
		after.category = 'Premium';
		const kinds = ordersFor(products[0], after, refs, 'edit', 's1').map((o) => o.kind);
		expect(kinds).toEqual(['catalog.update_sku_cost', 'inventory.set_reorder_threshold', 'catalog.update_product']);
		expect(ordersFor(products[0], structuredClone(products[0]), refs, 'edit')).toEqual([]);
	});

	it('turns a delivery into the amount that arrived, and a count into the number counted', () => {
		const { products, refs } = world();
		const delivered = structuredClone(products[0]);
		delivered.stock.find((s) => s.shopId === 's1')!.onShelf = 15;
		expect(ordersFor(products[0], delivered, refs, 'delivery', 's1')).toMatchObject([
			{ shopId: 's1', kind: 'inventory.restock', payload: { sku: 'T', location: 'shop-1', quantity: 5, funding: 'none' } }
		]);
		const counted = structuredClone(products[0]);
		counted.stock.find((s) => s.shopId === 's2')!.onShelf = 1;
		expect(ordersFor(products[0], counted, refs, 'count', 's2', 'Damaged')).toMatchObject([
			{ shopId: 's2', kind: 'inventory.set_stock_to', payload: { quantity: 1, reason_note: 'Damaged' } }
		]);
		// A "delivery" that lowers the shelf is never sent as stock removal.
		const lower = structuredClone(products[0]);
		lower.stock.find((s) => s.shopId === 's1')!.onShelf = 3;
		expect(ordersFor(products[0], lower, refs, 'delivery', 's1')).toEqual([]);
	});
});
