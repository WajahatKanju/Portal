import { pages } from '../pages';
import { safeNext } from './redirect';

/** Pages that need a signed-in owner. Everything else (landing, login, /v1/auth/*) stays public. */
const PROTECTED_PREFIXES = [...pages.filter((p) => p.audience === 'signedIn').map((p) => p.path), '/dev'];
/** Pages only for visitors who are not signed in. A signed-in owner has no business on them. */
const SIGNED_OUT_PREFIXES = [...pages.filter((p) => p.audience === 'signedOut').map((p) => p.path), '/recover'];

export function isSignedOutOnlyPath(pathname: string): boolean {
	return SIGNED_OUT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function isProtectedPath(pathname: string): boolean {
	return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Where this request should be sent instead, or null to let it through.
 *  - signed out on a protected page → /login?next=<where they were going>
 *  - signed in on /login, /register or /recover → straight to ?next (or My Shops)
 * Pure on purpose: the hook just applies the answer.
 */
export function guardRedirect(url: { pathname: string; search: string }, owner: unknown): string | null {
	if (!owner && isProtectedPath(url.pathname)) {
		return `/login?next=${encodeURIComponent(url.pathname + url.search)}`;
	}
	if (owner && isSignedOutOnlyPath(url.pathname)) {
		return safeNext(new URLSearchParams(url.search).get('next'));
	}
	return null;
}

/** Pages whose HTML must never be served from the browser cache (back button after sign-out). */
export const isPrivatePage = (pathname: string) =>
	isProtectedPath(pathname) || pathname === '/login' || pathname === '/api' || pathname.startsWith('/api/');
