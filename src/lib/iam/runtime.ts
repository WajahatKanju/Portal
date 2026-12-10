import { edgeUrl } from './config';

/**
 * Server-only. Reads process.env directly so it does not depend on SvelteKit's env module
 * names. In production the value comes from the container environment; in dev we load .env
 * ourselves (variables already set win).
 */
const dev = import.meta.env.DEV;
if (dev) {
	try {
		process.loadEnvFile('.env');
	} catch {
		// No .env file: defaults below apply.
	}
}

/** Where server-side code reaches IAM and Platform. In dev it falls back to the mock edge. */
export function getEdgeUrl(): string {
	if (dev && !process.env.EDGE_URL?.trim()) return 'http://127.0.0.1:8082';
	return edgeUrl(process.env);
}
