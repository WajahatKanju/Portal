import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../lib/shop/management';
import { apiJson, requireOwnerMfa } from '../../../../../lib/shop/server-access';

/** Staff for this shop. `available: false` means this deployment has no management route yet. */
export const GET: RequestHandler = async (event) => {
	const refused = requireOwnerMfa(event.locals.owner);
	if (refused) return refused;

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
