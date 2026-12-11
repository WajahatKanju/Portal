import type { PageServerLoad, Actions } from './$types';
import { listSenders } from '../../lib/shop/messaging';
import { getEdgeUrl } from '../../lib/iam/runtime';
import { apiJson } from '../../lib/shop/server-access';

export const load: PageServerLoad = async ({ locals, request }) => {
	const owner = locals.owner;
	if (!owner) return { senders: [] };

	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const result = await listSenders(cookie, edge);
	return { senders: result.ok ? result.value : [] };
};

export const actions: Actions = {
	queue: async ({ locals, request }) => {
		const owner = locals.owner;
		if (!owner) return apiJson({ error: { code: 'unauthorized', message: 'Sign in again.' } }, 401);

		const form = await request.formData();
		const senderId = (form.get('sender_id') ?? '').toString().trim();
		const to = (form.get('to') ?? '').toString().trim();
		const bodyText = (form.get('body_text') ?? '').toString().trim();
		const purpose = (form.get('purpose') ?? 'owner_message').toString().trim();
		const category = (form.get('category') ?? 'transactional').toString().trim();
		const idempotencyKey = (form.get('idempotency_key') ?? '').toString().trim() || crypto.randomUUID();
		const shopId = (form.get('shop_id') ?? '').toString().trim();

		if (!senderId || !to || !bodyText || !shopId) {
			return apiJson({ error: { code: 'invalid_request', message: 'sender_id, to, body_text and shop_id are required.' } }, 400);
		}

		const cookie = request.headers.get('cookie') ?? '';
		const edge = getEdgeUrl();
		const { queueMessage } = await import('../../lib/shop/messaging');
		const result = await queueMessage(senderId, to, bodyText, purpose, category, idempotencyKey, cookie, edge, owner.tenantId, shopId);
		if (!result.ok) return apiJson({ error: { code: 'upstream', message: result.message } }, result.status);
		return apiJson({ ok: true, id: result.id, status: result.status });
	}
};
