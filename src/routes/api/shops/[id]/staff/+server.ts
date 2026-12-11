import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../lib/shop/management';
import { apiJson } from '../../../../../lib/shop/server-access';

/** Staff for this shop. `available: false` means this deployment has no management route yet. */
export const GET: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiJson({ error: { code: 'unauthorized', message: 'Sign in again.' } }, 401);

	const result = await createManagementClient({
		baseUrl: getEdgeUrl(),
		cookie: event.request.headers.get('cookie') ?? ''
	}).listStaff(event.params.id);

	if (!result.ok) {
		return apiJson(
			{
				error: {
					code: result.available ? 'upstream' : 'not_available',
					message: result.message
				},
				available: result.available
			},
			result.status || 502
		);
	}
	return apiJson({ shopId: event.params.id, staff: result.value, available: true });
};
