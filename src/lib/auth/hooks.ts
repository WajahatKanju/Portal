import { can } from '../access';
import { createIamClient } from '../iam/client';
import { pageFor } from '../pages';
import { guardRedirect, isPrivatePage, isProtectedPath } from './guard';
import type { Owner } from './types';

export type OwnerRead = { state: 'signed_in'; owner: Owner } | { state: 'signed_out' } | { state: 'unavailable' };

/**
 * Recent answers per cookie. Every page and every data call asks "who is this?", and each ask is a
 * round trip to IAM. A short memory makes a busy page fast, and lets a signed-in owner ride out a
 * short IAM hiccup instead of being thrown out. Signing out clears it at once (see forget()).
 */
const FRESH_MS = 20_000;
const STALE_OK_MS = 10 * 60_000;
const MAX_ENTRIES = 500;
const remembered = new Map<string, { owner: Owner; at: number }>();

export function forgetOwners() {
	remembered.clear();
}

function remember(cookie: string, owner: Owner, now: number) {
	if (remembered.size >= MAX_ENTRIES) remembered.delete(remembered.keys().next().value as string);
	remembered.set(cookie, { owner, at: now });
}

/** Asks IAM (through the edge) who this cookie belongs to. */
export async function readOwnerState(
	cookie: string,
	edge: string,
	fetchFn?: typeof fetch,
	now: () => number = Date.now
): Promise<OwnerRead> {
	if (!cookie) return { state: 'signed_out' }; // anonymous visitors never cost a network call
	const known = remembered.get(cookie);
	if (known && now() - known.at < FRESH_MS) return { state: 'signed_in', owner: known.owner };

	const result = await createIamClient({ baseUrl: edge, cookie, fetchFn }).session();
	if (!result.ok) {
		console.warn(`[auth] could not read the IAM session (${result.failure.code})`);
		// IAM is not answering. If it vouched for this cookie a few minutes ago, keep them signed in.
		if (known && now() - known.at < STALE_OK_MS) return { state: 'signed_in', owner: known.owner };
		return { state: 'unavailable' };
	}
	if (!result.value) {
		remembered.delete(cookie);
		return { state: 'signed_out' };
	}
	const owner: Owner = {
		tenantId: result.value.tenantId,
		assurance: result.value.assurance,
		emailVerificationRequired: result.value.emailVerificationRequired,
		accountRecoveryEnabled: result.value.accountRecoveryEnabled
	};
	remember(cookie, owner, now());
	return { state: 'signed_in', owner };
}

/** The signed-in owner, or null for anyone not signed in (or when IAM cannot say). */
export async function readOwner(cookie: string, edge: string, fetchFn?: typeof fetch): Promise<Owner | null> {
	const read = await readOwnerState(cookie, edge, fetchFn);
	return read.state === 'signed_in' ? read.owner : null;
}

/** Puts the signed-in owner (or null) on event.locals for every request. */
export async function attachOwner(
	event: { request: Request; locals: App.Locals },
	edge: string,
	fetchFn?: typeof fetch
): Promise<void> {
	const read = await readOwnerState(event.request.headers.get('cookie') ?? '', edge, fetchFn);
	event.locals.owner = read.state === 'signed_in' ? read.owner : null;
	event.locals.authUnavailable = read.state === 'unavailable';
}

/** A 303 to login (or away from login) when the route rules say so; null lets the request continue. */
export function guardRequest(event: { url: URL; locals: App.Locals }): Response | null {
	// We could not tell who this is. Sending them to the login page would sign a signed-in owner out.
	if (event.locals.authUnavailable && isProtectedPath(event.url.pathname)) {
		return new Response(
			'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="3"><title>One moment</title><body style="font:16px system-ui;text-align:center;padding:4rem 1rem"><h1>Sign-in service is busy</h1><p>You are still signed in. Trying again in a moment…</p>',
			{ status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'retry-after': '3' } }
		);
	}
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
