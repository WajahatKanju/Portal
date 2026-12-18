import { describe, expect, it } from 'vitest';
import { readFeed, toProducts, type FeedItem } from './feed';
import { level } from './model';

const item = (over: Partial<FeedItem> = {}): FeedItem => ({
	product_id: 'p1', name: 'Green Tea', sku: 'TEA-G', location: 'shop-1', cost_minor: 300, price_minor: 500, on_hand: 12, available: 12, ...over
});

describe('the till product list', () => {
	it('keeps good rows, drops rows without a code or name, and tolerates junk', () => {
		const feed = readFeed('s1', { reported_at: '2026-12-16T10:00:00Z', items: [item(), { name: 'No code' }, null, { sku: 'X' }, { sku: 'Y', name: 'Y', price_minor: 'free' }] });
		expect(feed.items.map((i) => i.sku)).toEqual(['TEA-G', 'Y']);
		expect(feed.items[1].price_minor).toBe(-1);
		expect(feed.reportedAt).toBe('2026-12-16T10:00:00Z');
		expect(readFeed('s1', null)).toEqual({ shopId: 's1', items: [], reportedAt: null });
	});

	it('shows one product with a shelf per shop when two shops sell the same code', () => {
		const { products, refs } = toProducts([
			{ shopId: 's1', reportedAt: null, items: [item(), item({ sku: 'B', name: 'Black Tea', product_id: 'p2' })] },
			{ shopId: 's2', reportedAt: null, items: [item({ on_hand: 3, available: 3, product_id: 'q1', location: 'shop-9' })] }
		]);
		expect(products.map((p) => p.name)).toEqual(['Black Tea', 'Green Tea']);
		const tea = products.find((p) => p.id === 'TEA-G')!;
		expect(tea.stock).toEqual([
			{ shopId: 's1', onShelf: 12, setAside: 0 },
			{ shopId: 's2', onShelf: 3, setAside: 0 }
		]);
		expect(tea).toMatchObject({ priceMinor: 500, costMinor: 300 });
		expect(refs.get('TEA-G')!.get('s2')).toEqual({ productId: 'q1', location: 'shop-9' });
	});

	it('agrees with the till about what is low, sold out, or fine', () => {
		const low = toProducts([{ shopId: 's', reportedAt: null, items: [item({ on_hand: 4, available: 4, low: true, reorder_at: 6 })] }]).products[0];
		const fine = toProducts([{ shopId: 's', reportedAt: null, items: [item({ on_hand: 4, available: 4 })] }]).products[0];
		const out = toProducts([{ shopId: 's', reportedAt: null, items: [item({ on_hand: 0, available: 0, low: true })] }]).products[0];
		expect(level(low)).toBe('low');
		expect(level(fine)).toBe('ok');
		expect(level(out)).toBe('out');
	});

	it('leaves the price unset, not zero, when the till has none', () => {
		const p = toProducts([{ shopId: 's', reportedAt: null, items: [item({ price_minor: -1 })] }]).products[0];
		expect(p.priceMinor).toBeUndefined();
	});
});
