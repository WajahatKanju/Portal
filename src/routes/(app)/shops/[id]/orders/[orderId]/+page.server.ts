import { freshnessOf, loadShopView } from '../../../../../../lib/shop/view-load';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, request, params }) => {
	const view = await loadShopView({ locals, request }, params.id);
	return {
		shopId: view.shopId,
		shop: view.shop,
		failure: view.failure,
		code: view.code,
		freshness: freshnessOf(view.feed),
		orderId: params.orderId,
		order: view.feed?.orders.find((candidate) => candidate.orderId === params.orderId) ?? null
	};
};
