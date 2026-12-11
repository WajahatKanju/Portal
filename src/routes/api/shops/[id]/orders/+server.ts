import type { RequestHandler } from './$types';
import { apiError, apiJson, shopDataFor } from '../../../../../lib/shop/server-access';

/**
 * Recent orders. In Portal an order is the sale Sync projects from the POS.
 * Optional query: `status` (settled, correction, voided) and `limit` (1-50).
 */
export const GET: RequestHandler = async (event) => {
	const result = await shopDataFor(event, event.params.id);
	if (!result.ok) return apiError(result);

	const url = event.url;
	const status = (url.searchParams.get('status') ?? '').trim().toLowerCase();
	const rawLimit = Number(url.searchParams.get('limit') ?? '');
	const limit = Number.isSafeInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 50;

	const orders = result.value.data.orders
		.filter((order) => !status || order.status === status)
		.slice(0, limit);
	return apiJson({ shopId: event.params.id, orders, total: result.value.data.orders.length });
};
