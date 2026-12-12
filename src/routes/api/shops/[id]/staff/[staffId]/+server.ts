import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../../lib/shop/management';
import { apiJson, requireOwnerMfa } from '../../../../../../lib/shop/server-access';

/** Enable or disable one staff member. Body: `{ "active": true|false }`. */
export const PATCH: RequestHandler = async (event) => {
	const refused = requireOwnerMfa(event.locals.owner);
	if (refused) return refused;

	let active: boolean | null = null;
	try {
		const parsed: unknown = await event.request.json();
		if (typeof parsed === 'object' && parsed !== null && typeof (parsed as { active?: unknown }).active === 'boolean') {
			active = (parsed as { active: boolean }).active;
		}
	} catch {
		// Fall through to the validation error.
	}
	if (active === null) return apiJson({ error: { code: 'invalid_request', message: 'active must be true or false.' } }, 400);

	const result = await createManagementClient({
		baseUrl: getEdgeUrl(),
		cookie: event.request.headers.get('cookie') ?? ''
	}).setStaffActive(event.params.id, event.params.staffId, active);

	if (!result.ok) {
		return apiJson({ error: { code: result.available ? 'upstream' : 'not_available', message: result.message } }, result.status || 502);
	}
	return apiJson({ shopId: event.params.id, staff: result.value });
};
