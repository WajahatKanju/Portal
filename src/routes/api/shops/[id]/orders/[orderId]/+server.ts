import type { RequestHandler } from './$types';
import { apiError, apiJson, shopDataFor } from '../../../../../../lib/shop/server-access';

/** One order with its line items when the producer sent them. */
export const GET: RequestHandler = async (event) => {
	const result = await shopDataFor(event, event.params.id);
	if (!result.ok) return apiError(result);

	const order = result.value.data.orders.find((candidate) => candidate.orderId === event.params.orderId);
	if (!order) {
		return apiJson({ error: { code: 'not_found', message: 'That order is not in the recent feed.' } }, 404);
	}
	return apiJson({ shopId: event.params.id, order });
};
