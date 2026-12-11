import type { RequestHandler } from './$types';
import { getEdgeUrl } from '../../../../../lib/iam/runtime';
import { createManagementClient } from '../../../../../lib/shop/management';
import { apiError, apiJson, shopDataFor } from '../../../../../lib/shop/server-access';

/** Read the live stock rows for this shop. */
export const GET: RequestHandler = async (event) => {
	const result = await shopDataFor(event, event.params.id);
	if (!result.ok) return apiError(result);
	return apiJson({
		shopId: event.params.id,
		inventory: result.value.data.inventory,
		summary: result.value.data.summary
	});
};

/**
 * Adjust one SKU. Body: `{ "sku": "...", "delta": 5 }` or `{ "sku": "...", "set": 20 }`.
 * Served by the portal-shaped management route; a deployment without it gets
 * 501 `not_available` and the UI can hide the control.
 */
export const POST: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiJson({ error: { code: 'unauthorized', message: 'Sign in again.' } }, 401);

	let body: Record<string, unknown>;
	try {
		const parsed: unknown = await event.request.json();
		body = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
	} catch {
		return apiJson({ error: { code: 'invalid_body', message: 'Send a JSON object.' } }, 400);
	}
	const sku = typeof body.sku === 'string' ? body.sku.trim() : '';
	if (!sku) return apiJson({ error: { code: 'invalid_request', message: 'sku is required.' } }, 400);
	const delta = typeof body.delta === 'number' && Number.isSafeInteger(body.delta) ? body.delta : null;
	const set = typeof body.set === 'number' && Number.isSafeInteger(body.set) ? body.set : null;
	if (delta === null && set === null) {
		return apiJson({ error: { code: 'invalid_request', message: 'Send an integer delta or set.' } }, 400);
	}

	const client = createManagementClient({
		baseUrl: getEdgeUrl(),
		cookie: event.request.headers.get('cookie') ?? ''
	});
	const result = await client.adjustStock(event.params.id, sku, delta !== null ? { delta } : { set: set! });
	if (!result.ok) {
		return apiJson({ error: { code: result.available ? 'upstream' : 'not_available', message: result.message } }, result.status || 502);
	}
	return apiJson({ shopId: event.params.id, item: result.value });
};
