/**
 * Prefixes an app route. The portal ships on the domain root, so `base` is empty.
 * Root-relative `href`s, `goto()` and `redirect()` are not prefixed automatically,
 * so every in-app destination goes through here. Paths that point at the edge
 * (`/v1/...`) must NOT use this.
 */
export const base = '';

export function appPath(path = '/'): string {
	const suffix = path.startsWith('/') ? path : `/${path}`;
	return `${base}${suffix}`;
}
