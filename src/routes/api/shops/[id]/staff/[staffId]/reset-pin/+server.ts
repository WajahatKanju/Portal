import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../../../lib/shop/management';
import { apiJson, requireOwnerMfa } from '../../../../../../../lib/shop/server-access';

/** Clear one staff member's POS PIN so the next sign-in asks for a new one. */
export const POST: RequestHandler = async (event) => {
	const refused = requireOwnerMfa(event.locals.owner);
	if (refused) return refused;

	const result = await createManagementClient({
		baseUrl: getEdgeUrl(),
		cookie: event.request.headers.get('cookie') ?? ''
	}).resetPin(event.params.id, event.params.staffId);

	if (!result.ok) {
		return apiJson({ error: { code: result.available ? 'upstream' : 'not_available', message: result.message } }, result.status || 502);
	}
	return apiJson({ shopId: event.params.id, staff: result.value });
};
