import type { RequestHandler } from './$types';
import { apiError, apiJson } from '../../../lib/shop/server-access';
import { queueMessage } from '../../../lib/shop/messaging';
import { getEdgeUrl } from '../../../lib/iam/runtime';

/**
 * Queues a message through Messaging's owner surface.
 * Body: { sender_id, to, body_text, shop_id, purpose?, category?, idempotency_key? }
 * The tenant is never taken from the request: Messaging gets it from the verified session
 * and rejects a shop or sender that is not the owner's.
 */
export const POST: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiError({ status: 401, code: 'unauthorized', message: 'Sign in again.' });

	let body: Record<string, unknown>;
	try {
		const parsed: unknown = await event.request.json();
		body = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
	} catch {
		return apiJson({ error: { code: 'invalid_body', message: 'Send a JSON object.' } }, 400);
	}

	const senderId = typeof body.sender_id === 'string' ? body.sender_id.trim() : '';
	const to = typeof body.to === 'string' ? body.to.trim() : '';
	const bodyText = typeof body.body_text === 'string' ? body.body_text.trim() : '';
	const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : 'owner_message';
	const category = typeof body.category === 'string' ? body.category.trim() : 'transactional';
	const shopId = typeof body.shop_id === 'string' ? body.shop_id.trim() : '';
	const idempotencyKey = typeof body.idempotency_key === 'string' && body.idempotency_key.trim() ? body.idempotency_key.trim() : crypto.randomUUID();

	if (!senderId) return apiJson({ error: { code: 'invalid_request', message: 'sender_id is required.' } }, 400);
	if (!to) return apiJson({ error: { code: 'invalid_request', message: 'to is required.' } }, 400);
	if (!bodyText) return apiJson({ error: { code: 'invalid_request', message: 'body_text is required.' } }, 400);
	if (!shopId) return apiJson({ error: { code: 'invalid_request', message: 'shop_id is required.' } }, 400);

	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const result = await queueMessage(senderId, to, bodyText, purpose, category, idempotencyKey, cookie, edge, shopId);
	if (!result.ok) return apiError({ status: result.status, code: 'upstream', message: result.message });
	return apiJson({ id: result.id, status: result.status });
};
