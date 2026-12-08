/** Browser-local repository of known shops. */
import { forgetShop, parseSavedShops, rememberShop, type SavedShop } from './domain';

const KEY = 'portal.shops.v1';

export function listShops(): SavedShop[] {
	try {
		return parseSavedShops(localStorage.getItem(KEY));
	} catch {
		return [];
	}
}

function persist(shops: SavedShop[]): SavedShop[] {
	try {
		localStorage.setItem(KEY, JSON.stringify(shops));
	} catch {
		// Private mode or full storage: keep working for this visit.
	}
	return shops;
}

export const saveShop = (shop: SavedShop) => persist(rememberShop(listShops(), shop));
export const removeShop = (shopId: string) => persist(forgetShop(listShops(), shopId));
