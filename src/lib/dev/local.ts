/** True only for loopback hostnames. Dev tooling checks this before it does anything. */
export const isLocalHost = (hostname: string): boolean =>
	hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';

export function isLocalUrl(url: string): boolean {
	try { return isLocalHost(new URL(url).hostname); } catch { return false; }
}
