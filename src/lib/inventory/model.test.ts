import { describe, expect, it } from 'vitest';
import { ago, available, filterProducts, freshness, productFreshness, level, levelText, money, stockValue, units, type Product } from './model';

const item = (stock: [string, number, number?][], extra: Partial<Product> = {}): Product => ({
	id: 'p',
	name: 'Sugar 1 kg',
	lowAt: 5,
	stock: stock.map(([shopId, onShelf, setAside = 0]) => ({ shopId, onShelf, setAside })),
	...extra
});

describe('products', () => {
	it('works out how full the shelves are', () => {
		expect(level(item([['a', 20]]))).toBe('ok');
		expect(level(item([['a', 7, 2]]))).toBe('low');
		expect(level(item([['a', 0]]))).toBe('out');
		// A full shelf in one shop must not hide an empty one in another.
		expect(level(item([['a', 40], ['b', 0]]))).toBe('low');
		expect(level(item([['a', 40], ['b', 0]]), 'b')).toBe('out');
	});

	it('says where stock is low, and counts in proper words', () => {
		expect(levelText(item([['a', 40], ['b', 0]]))).toBe('Low in 1 shop');
		expect(levelText(item([['a', 2]]))).toBe('Running low');
		expect([units('bag', 2), units('box', 3), units('loaf', 4), units('kg', 9), units('pack', 1)]).toEqual(['bags', 'boxes', 'loaves', 'kg', 'pack']);
	});

	it('counts and prices each option on its own', () => {
		const shirt = item([], {
			priceMinor: 100,
			variants: [
				{ id: 's', name: 'Small', stock: [{ shopId: 'a', onShelf: 10, setAside: 0 }] },
				{ id: 'l', name: 'Large', priceMinor: 200, stock: [{ shopId: 'a', onShelf: 2, setAside: 0 }] }
			]
		});
		expect(available(shirt)).toBe(12);
		expect(levelText(shirt)).toBe('Some options low');
		expect(stockValue([shirt])).toBe(1400);
		expect(filterProducts([shirt], { query: 'large' })).toHaveLength(1);
	});

	it('warns about dates, and ignores batches that are used up', () => {
		expect(freshness('2026-12-12', 30, '2026-12-13')).toBe('expired');
		expect(freshness('2026-12-13', 30, '2026-12-13')).toBe('soon');
		expect(freshness('2027-06-01', 30, '2026-12-13')).toBe('good');
		const old = { id: 'b', shopId: 'a', quantity: 0, expiresOn: '2020-01-01' };
		expect(productFreshness(item([['a', 1]], { batches: [old] }))).toBe('good');
		expect(productFreshness(item([['a', 1]], { batches: [{ ...old, quantity: 1 }] }))).toBe('expired');
	});

	it('filters by name, barcode and shop', () => {
		const list = [item([['a', 1]], { code: '123' })];
		expect(filterProducts(list, { query: 'SUG' })).toHaveLength(1);
		expect(filterProducts(list, { query: '23' })).toHaveLength(1);
		expect(filterProducts(list, { shopId: 'b' })).toHaveLength(0);
	});

	it('shows money and time in everyday words', () => {
		expect(money(245000)).toBe('Rs 2,450');
		expect(money(12050)).toBe('Rs 120.50');
		expect(stockValue([item([['a', 3]], { priceMinor: 100 })])).toBe(300);
		expect(stockValue([item([['a', 3]])])).toBeNull();
		expect(ago('2026-12-12T09:00:00Z', Date.parse('2026-12-12T11:00:00Z'))).toBe('2 hours ago');
	});
});
