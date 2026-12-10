/** Only same-site paths are allowed as a post-login target. Anything else falls back. */
export function safeNext(raw: string | null | undefined, fallback = '/shops'): string {
	if (!raw || !raw.startsWith('/')) return fallback;
	if (raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f]/.test(raw)) return fallback;
	if (raw === '/login' || raw.startsWith('/login?') || raw.startsWith('/login/')) return fallback;
	return raw;
}
