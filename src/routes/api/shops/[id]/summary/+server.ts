import type { RequestHandler } from './$types';
import { apiError, apiJson, shopDataFor } from '../../../../../lib/shop/server-access';

/** Sales totals, order count, freshness — the owner-home style summary for one shop. */
export const GET: RequestHandler = async (event) => {
	const result = await shopDataFor(event, event.params.id);
	if (!result.ok) return apiError(result);

	const { data } = result.value;
	return apiJson({
		shopId: event.params.id,
		status: data.status,
		summary: data.summary,
		orderCount: data.orders.length,
		lowStock: data.inventory.filter((item) => item.lowStock).length,
		lastSeenAt: data.lastSeenAt,
		asOf: data.asOf
	});
};
