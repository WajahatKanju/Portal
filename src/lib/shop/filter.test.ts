import { describe, expect, it } from 'vitest';
import { filterShops } from './filter';

const shops = [
	{ id: 'shop-aaa', name: 'Perfume House' },
	{ id: 'shop-bbb', name: 'General Store' }
];

describe('filterShops', () => {
	it('keeps every shop for a blank query', () => {
		expect(filterShops(shops, '   ')).toEqual(shops);
	});

	it('matches the name regardless of case', () => {
		expect(filterShops(shops, 'PERFUME')).toEqual([shops[0]]);
	});

	it('matches the shop id', () => {
		expect(filterShops(shops, 'bbb')).toEqual([shops[1]]);
	});

	it('returns nothing when no shop matches', () => {
		expect(filterShops(shops, 'bakery')).toEqual([]);
	});
});
