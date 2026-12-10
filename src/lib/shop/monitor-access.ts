/**
 * Server-side: may this session watch this shop live? Asks Sync's own scope check through the
 * edge. Sync forwards the IAM cookie to Platform's monitor-access (MFA + shop in the session's
 * tenant). The portal adds no ownership rule of its own.
 */
import type { Owner } from '../auth/types';
import type { MonitorScope } from './monitor';

export type MonitorAccess =
	| { state: 'ok'; scope: MonitorScope }
	| { state: 'signed_out' }
	| { state: 'needs_mfa' }
	| { state: 'denied' }
	| { state: 'unavailable'; message: string };

const unavailable = (): MonitorAccess => ({
	state: 'unavailable',
	message: 'Live data is temporarily unavailable. Try again in a moment.'
});

export async function checkMonitorAccess(
	shopId: string,
	owner: Owner | null,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<MonitorAccess> {
	if (!owner) return { state: 'signed_out' };
	const base = edge.replace(/\/+$/, '');
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/sync/monitor/scope?shop=${encodeURIComponent(shopId)}`, {
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(8_000)
		});
	} catch {
		return unavailable();
	}
	if (res.status === 401) return { state: 'signed_out' };
	// Sync answers 403 for every refusal. A password-only session is the one we can explain.
	if (res.status === 403) return owner.assurance === 'password' ? { state: 'needs_mfa' } : { state: 'denied' };
	if (!res.ok) return unavailable();

	const body = (await res.json().catch(() => null)) as { data?: Record<string, unknown> } | null;
	const data = body?.data;
	if (!data || typeof data.tenant !== 'string' || typeof data.shop !== 'string' || typeof data.stream !== 'string') {
		return unavailable();
	}
	if (data.tenant.toLowerCase() !== owner.tenantId.toLowerCase() || data.shop !== shopId) return { state: 'denied' };
	return { state: 'ok', scope: { tenant: data.tenant, shop: data.shop, stream: data.stream } };
}
