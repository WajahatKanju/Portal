import type { RequestHandler } from './$types';
import { apiError, apiJson } from '../../../../lib/shop/server-access';
import { listSenders } from '../../../../lib/shop/messaging';
import { getEdgeUrl } from '../../../../lib/iam/runtime';

/** Lists message senders the signed-in owner may use to queue messages. */
export const GET: RequestHandler = async (event) => {
	const owner = event.locals.owner;
	if (!owner) return apiError({ status: 401, code: 'unauthorized', message: 'Sign in again.' });

	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const result = await listSenders(cookie, edge);
	if (!result.ok) return apiError({ status: result.status, code: 'upstream', message: result.message });
	return apiJson({ senders: result.value });
};
