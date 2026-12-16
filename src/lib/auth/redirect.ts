/** Only same-site paths are allowed as a post-login target. Anything else falls back. */
export function safeNext(raw: string | null | undefined, fallback = '/reports'): string {
	if (!raw || !raw.startsWith('/')) return fallback;
	if (raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001f]/.test(raw)) return fallback;
	if (/^\/(login|register|recover)(\/|\?|$)/.test(raw)) return fallback;
	return raw;
}
