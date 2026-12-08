import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listShops, removeShop, saveShop } from './registry';

const shop = (shopId: string) => ({
	shopId, name: `Shop ${shopId}`, storefrontUrl: null, domainType: 'subdomain' as const, addedAt: '2026-01-01T00:00:00Z'
});

describe('registry', () => {
	beforeEach(() => localStorage.clear());
	afterEach(() => vi.restoreAllMocks());

	it('starts empty', () => expect(listShops()).toEqual([]));

	it('saves, lists and removes', () => {
		saveShop(shop('a'));
		saveShop(shop('b'));
		expect(listShops().map((s) => s.shopId)).toEqual(['b', 'a']);
		removeShop('b');
		expect(listShops().map((s) => s.shopId)).toEqual(['a']);
	});

	it('recovers from corrupt data', () => {
		localStorage.setItem('portal.shops.v1', '{broken');
		expect(listShops()).toEqual([]);
		expect(saveShop(shop('a'))).toHaveLength(1);
	});

	it('keeps working when storage refuses writes', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
		expect(saveShop(shop('a'))).toHaveLength(1);
	});
});
