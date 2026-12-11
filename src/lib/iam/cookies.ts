import type { Cookies } from '@sveltejs/kit';

/** IAM's host-only session cookie. Same name and attributes on every surface. */
export const SESSION_COOKIE = '__Host-iam-session';

/** The local mock edge names its cookie differently. Dev builds only: production never forwards it. */
const FORWARDED = import.meta.env.DEV ? [SESSION_COOKIE, 'mock-iam-session'] : [SESSION_COOKIE];

/**
 * Passes IAM's session cookie from an edge response onto the portal's response.
 *
 * The portal is served on the same origin as IAM, so the browser sends this cookie
 * to both. Server actions must copy it explicitly: a stronger factor (TOTP) replaces
 * the token, and a completed recovery clears it.
 */
export function forwardSessionCookies(raw: string[], cookies: Cookies): void {
	for (const header of raw) {
		const [pair, ...attrs] = header.split(';');
		const eq = pair.indexOf('=');
		if (eq < 0) continue;

		const name = pair.slice(0, eq).trim();
		if (!FORWARDED.includes(name)) continue;
		const value = pair.slice(eq + 1).trim();

		let maxAge: number | undefined;
		for (const attr of attrs) {
			const [key, val] = attr.split('=');
			if (key?.trim().toLowerCase() === 'max-age') {
				const n = Number(val);
				if (Number.isFinite(n)) maxAge = n;
			}
		}

		cookies.set(name, value, {
			path: '/',
			httpOnly: true,
			secure: true,
			sameSite: 'strict',
			...(maxAge !== undefined ? { maxAge } : {})
		});
	}
}
