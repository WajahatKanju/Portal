import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Whether the sync server answers, asked from the portal's own server so the
 * answer never depends on an address baked into the browser bundle at build time.
 * It says only up or down; nothing about the server leaks.
 */
export const GET: RequestHandler = async () => {
	const base = (process.env.SYNC_INTERNAL_URL || process.env.PUBLIC_SYNC_URL || 'http://localhost:8081').replace(/\/+$/, '');
	let healthy = false;
	try {
		healthy = (await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(4000) })).ok;
	} catch {
		healthy = false;
	}
	return json({ healthy }, { headers: { 'Cache-Control': 'no-store' } });
};
