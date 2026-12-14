import { fail } from '@sveltejs/kit';
import { getEdgeUrl } from '../../../lib/iam/runtime';
import { loadShopList } from '../../../lib/shop/list';
import { listSenders, queueMessage, showMessage } from '../../../lib/shop/messaging';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const field = (form: FormData, name: string): string => {
	const value = form.get(name);
	return typeof value === 'string' ? value.trim() : '';
};

export const load: PageServerLoad = async ({ locals, request }) => {
	const sendKey: string = crypto.randomUUID();
	const cookie = request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const [senders, list] = await Promise.all([listSenders(cookie, edge), loadShopList(locals.owner, cookie, edge)]);
	return {
		senders: senders.ok ? senders.value.filter((s) => s.status !== 'revoked') : [],
		shops: list.shops.map(({ id, name }) => ({ id, name })),
		failure: senders.ok ? list.failure : senders.message,
		sendKey
	};
};

export const actions: Actions = {
	queue: async ({ locals, request }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const form = await request.formData();
		const [senderId, shopId, to, text, key] = ['sender_id', 'shop_id', 'to', 'body_text', 'idempotency_key'].map((n) => field(form, n));
		if (!senderId || !shopId || !to || !text || !UUID.test(key)) {
			return fail(400, { message: 'Choose a sender and shop, then enter a number and a message.' });
		}
		const result = await queueMessage(senderId, to, text, 'operational', 'transactional', key,
			request.headers.get('cookie') ?? '', getEdgeUrl(), shopId);
		if (!result.ok) {
			const mfaRequired = result.status === 403 && /mfa/i.test(result.message);
			return fail(result.status, {
				message: mfaRequired
					? 'Confirm with your authenticator to send messages. Sign in with your authenticator code, then try again.'
					: result.message,
				mfaRequired
			});
		}
		return { queued: { id: result.id, status: result.status, bodyText: result.bodyText, to: result.to, senderId: result.senderId, shopId: result.shopId, queuedAt: result.queuedAt } };
	},

	status: async ({ locals, request }) => {
		if (!locals.owner) return fail(401, { message: 'Sign in again.' });
		const id = field(await request.formData(), 'id');
		const result = await showMessage(id, request.headers.get('cookie') ?? '', getEdgeUrl());
		if (!result.ok) return fail(result.status, { message: result.message });
		return {
			checked: {
				id,
				status: result.status,
				recipient: result.recipient,
				attempts: result.attempts,
				lastError: result.lastError,
				bodyText: result.bodyText,
				sender: result.sender,
				queuedAt: result.queuedAt,
				device: result.device,
				user: result.user
			}
		};
	}
};
