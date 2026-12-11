import type { RequestHandler } from './$types';
import { apiError, apiJson, shopDataFor } from '../../../../../lib/shop/server-access';

/**
 * Everything the shop UI needs from the live feed in one round trip:
 * status, orders (recent sales), inventory, totals and recent notifications.
 */
export const GET: RequestHandler = async (event) => {
	const result = await shopDataFor(event, event.params.id);
	if (!result.ok) return apiError(result);
	return apiJson({
		shopId: event.params.id,
		generatedAt: new Date().toISOString(),
		...result.value.data
	});
};
