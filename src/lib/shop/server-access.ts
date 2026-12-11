/**
 * Shared server-side plumbing for the portal's JSON API. Each route asks the
 * same two questions the page does: is there a session, and may it watch this
 * shop? The answer comes from Sync/Platform through the edge, never from a rule
 * the portal invents.
 */
import { getEdgeUrl } from '../iam/runtime';
import { checkMonitorAccess } from './monitor-access';
import { shopDataFrom, type ShopData } from './portal-data';
import { readSnapshot } from './snapshot-server';

export type ApiResult<T> =
	| { ok: true; value: T }
	| { ok: false; status: number; code: string; message: string };

export interface ShopDataResult {
	data: ShopData;
}

export async function shopDataFor(
	event: { locals: App.Locals; request: Request },
	shopId: string,
	timeoutMs?: number
): Promise<ApiResult<ShopDataResult>> {
	const owner = event.locals.owner;
	if (!owner) return { ok: false, status: 401, code: 'unauthorized', message: 'Sign in again.' };

	const cookie = event.request.headers.get('cookie') ?? '';
	const edge = getEdgeUrl();
	const access = await checkMonitorAccess(shopId, owner, cookie, edge);
	if (access.state === 'signed_out') {
		return { ok: false, status: 401, code: 'unauthorized', message: 'Sign in again.' };
	}
	if (access.state === 'needs_mfa') {
		return {
			ok: false,
			status: 403,
			code: 'mfa_required',
			message: 'Live shop data needs a sign-in with your authenticator code.'
		};
	}
	if (access.state === 'denied') {
		return { ok: false, status: 403, code: 'forbidden', message: 'This session cannot read this shop.' };
	}
	if (access.state === 'unavailable') {
		return { ok: false, status: 503, code: 'unavailable', message: access.message };
	}

	const snapshot = await readSnapshot(access.scope, cookie, edge, timeoutMs ? { timeoutMs } : {});
	if (!snapshot) {
		return {
			ok: false,
			status: 503,
			code: 'unavailable',
			message: 'Live data did not answer in time. Try again in a moment.'
		};
	}
	const data = shopDataFrom(snapshot, shopId);
	return { ok: true, value: { data } };
}

export function apiError(failure: { status: number; code: string; message: string }): Response {
	return new Response(JSON.stringify({ error: { code: failure.code, message: failure.message } }), {
		status: failure.status,
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' }
	});
}

export function apiJson(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' }
	});
}
