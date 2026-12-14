import type { RequestHandler } from './$types';
import { apiError, apiJson } from '../../../../lib/shop/server-access';
import { showMessage } from '../../../../lib/shop/messaging';
import { getEdgeUrl } from '../../../../lib/iam/runtime';

/** Returns the status of one queued message job. */
export const GET: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiError({ status: 401, code: 'unauthorized', message: 'Sign in again.' });

	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const result = await showMessage(event.params.id, cookie, edge);
	if (!result.ok) return apiError({ status: result.status, code: 'upstream', message: result.message });
	return apiJson({
		id: event.params.id,
		status: result.status,
		category: result.category,
		purpose: result.purpose,
		recipient: result.recipient,
		attempts: result.attempts,
		lastError: result.lastError,
		bodyText: result.bodyText,
		sender: result.sender,
		queuedAt: result.queuedAt,
		device: result.device,
		user: result.user
	});
};
