import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { listSenders } from '../../lib/shop/messaging';
import { getEdgeUrl } from '../../lib/iam/runtime';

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
		if (!owner) return fail(401, { error: { code: 'unauthorized', message: 'Sign in again.' } });

		const form = await request.formData();
		const senderId = (form.get('sender_id') ?? '').toString().trim();
		const to = (form.get('to') ?? '').toString().trim();
		const bodyText = (form.get('body_text') ?? '').toString().trim();
		const purpose = (form.get('purpose') ?? 'owner_message').toString().trim();
		const category = (form.get('category') ?? 'transactional').toString().trim();
		const idempotencyKey = (form.get('idempotency_key') ?? '').toString().trim() || crypto.randomUUID();
		const shopId = (form.get('shop_id') ?? '').toString().trim();

		if (!senderId || !to || !bodyText || !shopId) {
			return fail(400, { error: { code: 'invalid_request', message: 'sender_id, to, body_text and shop_id are required.' } });
		}

		const cookie = request.headers.get('cookie') ?? '';
		const edge = getEdgeUrl();
		const { queueMessage } = await import('../../lib/shop/messaging');
		const result = await queueMessage(senderId, to, bodyText, purpose, category, idempotencyKey, cookie, edge, owner.tenantId, shopId);
		if (!result.ok) return fail(result.status, { error: { code: 'upstream', message: result.message } });
		return { ok: true, id: result.id, status: result.status };
	}
};
