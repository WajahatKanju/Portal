import { redirect } from '@sveltejs/kit';
import type { TenantShop } from '../../../../../lib/iam/platform';
import { appPath } from '../../../../../lib/paths';
import type { InventoryItem } from '../../../../../lib/shop/portal-data';
import type { Freshness } from '../../../../../lib/shop/view-load';

/** What the old screen was built to show. */
type OldStockData = {
	shopId: string;
	shop: TenantShop | null;
	failure: string | null;
	code: string | null;
	freshness: Freshness | null;
	inventory: InventoryItem[];
};

/** The old stock screen is replaced by My products. */
export const load = async (): Promise<OldStockData> => redirect(307, appPath('/inventory'));
