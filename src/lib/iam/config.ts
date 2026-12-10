/**
 * Where server-side code reaches the edge (the one origin that fronts IAM and
 * Platform). Browser code never needs this: it uses relative URLs.
 *   dev with the mock edge : http://127.0.0.1:8082
 *   dev with the real stack: http://localhost:8080
 *   production             : http://127.0.0.1:<edge port> or the public https URL
 */
export function edgeUrl(env: Record<string, string | undefined>): string {
	const raw = (env.EDGE_URL ?? '').trim().replace(/\/+$/, '');
	if (!raw) throw new Error('EDGE_URL is not set. It must point at the edge in front of IAM and Platform.');
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new Error(`EDGE_URL is not a valid URL: ${raw}`);
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error('EDGE_URL must start with http:// or https://');
	}
	return raw;
}
