/** The signed-in owner's shops, as Platform reports them. */
import type { Owner } from '../auth/types';
import { createPlatformClient, type TenantShop } from '../iam/platform';

export interface ShopList {
	businessName: string;
	shops: TenantShop[];
	/** Set when the list could not be loaded, so "no shops" and "could not ask" look different. */
	failure: string | null;
}

const failed = (failure: string): ShopList => ({ businessName: '', shops: [], failure });

export async function loadShopList(
	owner: Owner | null,
	cookie: string,
	edge: string,
	fetchFn?: typeof fetch
): Promise<ShopList> {
	if (!owner) return failed('Sign in to see your shops.');
	const result = await createPlatformClient({ baseUrl: edge, cookie, fetchFn }).tenant(owner.tenantId);
	if (!result.ok) return failed(result.failure.message);
	if (!result.value) return failed('Platform did not let this session read your business.');
	return {
		businessName: result.value.displayName,
		// Main shop first, then by name.
		shops: [...result.value.shops].sort((a, b) => Number(b.main) - Number(a.main) || a.name.localeCompare(b.name)),
		failure: null
	};
}
