import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../../../lib/shop/management';
import { apiJson } from '../../../../../../../lib/shop/server-access';

/** Clear one staff member's POS PIN so the next sign-in asks for a new one. */
export const POST: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiJson({ error: { code: 'unauthorized', message: 'Sign in again.' } }, 401);

	const result = await createManagementClient({
		baseUrl: getEdgeUrl(),
		cookie: event.request.headers.get('cookie') ?? ''
	}).resetPin(event.params.id, event.params.staffId);

	if (!result.ok) {
		return apiJson({ error: { code: result.available ? 'upstream' : 'not_available', message: result.message } }, result.status || 502);
	}
	return apiJson({ shopId: event.params.id, staff: result.value });
};
