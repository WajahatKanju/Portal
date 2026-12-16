import { can } from '../../../../../lib/access';
import { redactForRole } from '../../../../../lib/reports/redact';
import { loadShopView } from '../../../../../lib/shop/view-load';
import type { LayoutServerLoad } from './$types';

/** Loaded once for every report tab, so moving between tabs does not ask Sync again. */
export const load: LayoutServerLoad = async ({ locals, request, params }) => {
	const view = await loadShopView({ locals, request }, params.id);
	const canMoney = can(locals.owner, 'money.view');
	return {
		shopId: view.shopId,
		shopName: view.shop?.name ?? 'Shop',
		failure: view.failure,
		code: view.code,
		feed: view.feed ? redactForRole(view.feed, canMoney) : null,
		canMoney,
		generatedAt: new Date().toISOString()
	};
};
