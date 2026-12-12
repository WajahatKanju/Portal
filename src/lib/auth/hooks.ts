import { can } from '../access';
import { createIamClient } from '../iam/client';
import { pageFor } from '../pages';
import { guardRedirect, isPrivatePage } from './guard';
import type { Owner } from './types';

/** Asks IAM (through the edge) who this cookie belongs to. Null for anyone not signed in. */
export async function readOwner(cookie: string, edge: string, fetchFn?: typeof fetch): Promise<Owner | null> {
	if (!cookie) return null; // anonymous visitors never cost a network call
	const result = await createIamClient({ baseUrl: edge, cookie, fetchFn }).session();
	if (!result.ok) {
		console.warn(`[auth] could not read the IAM session (${result.failure.code})`);
		return null;
	}
	return result.value
		? {
				tenantId: result.value.tenantId,
				assurance: result.value.assurance,
				emailVerificationRequired: result.value.emailVerificationRequired,
				accountRecoveryEnabled: result.value.accountRecoveryEnabled
			}
		: null;
}

/** Puts the signed-in owner (or null) on event.locals for every request. */
export async function attachOwner(
	event: { request: Request; locals: App.Locals },
	edge: string,
	fetchFn?: typeof fetch
): Promise<void> {
	event.locals.owner = await readOwner(event.request.headers.get('cookie') ?? '', edge, fetchFn);
}

/** A 303 to login (or away from login) when the route rules say so; null lets the request continue. */
export function guardRequest(event: { url: URL; locals: App.Locals }): Response | null {
	const to = guardRedirect(event.url, event.locals.owner);
	if (!to) return refuse(event);
	return new Response(null, { status: 303, headers: { location: to, 'cache-control': 'private, no-store' } });
}

/** Signed in, but this page is not for them. Hiding the menu item alone would protect nothing. */
function refuse(event: { url: URL; locals: App.Locals }): Response | null {
	const { owner } = event.locals;
	const needed = pageFor(event.url.pathname)?.permission;
	if (!owner || !needed || can(owner, needed)) return null;
	return new Response(
		'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Not available</title><body style="font:16px system-ui;text-align:center;padding:4rem 1rem"><h1>This page isn\u2019t available to you</h1><p>Ask the shop owner if you need it.</p><p><a href="/account">Go to my account</a></p>',
		{ status: 403, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store' } }
	);
}

/** Signed-in pages and the login page must not be replayed from the cache after sign-out. */
export function markPrivate(pathname: string, response: Response): Response {
	if (!isPrivatePage(pathname)) return response;
	try {
		response.headers.set('cache-control', 'private, no-store');
	} catch {
		// Immutable headers (a proxied response): leave it as it is.
	}
	return response;
}
