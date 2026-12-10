/**
 * Platform calls made on behalf of the signed-in owner, through the edge. The browser's IAM
 * cookie is forwarded and the edge turns it into the principal Platform checks.
 * Phase B grows this (list shops, create shop, claim codes).
 */
import type { IamClientOptions, IamResult } from './client';

export interface TenantShop {
	id: string;
	name: string;
	status: string;
	main: boolean;
}

export interface TenantInfo {
	tenantId: string;
	displayName: string;
	status: string;
	mainShopId: string | null;
	shops: TenantShop[];
}

export interface PlatformClient {
	/** ok(null) when the session cannot see this tenant (signed out, or not yours). */
	tenant(tenantId: string): Promise<IamResult<TenantInfo | null>>;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

export function createPlatformClient(options: IamClientOptions = {}): PlatformClient {
	const base = (options.baseUrl ?? '').replace(/\/+$/, '');
	const doFetch = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
	const unavailable = {
		ok: false as const,
		failure: { code: 'unavailable' as const, message: 'The service is temporarily unavailable. Try again in a moment.' }
	};

	return {
		async tenant(tenantId) {
			const headers: Record<string, string> = { Accept: 'application/json' };
			if (options.cookie) headers.Cookie = options.cookie;

			let res: Response;
			try {
				res = await doFetch(`${base}/v1/tenants/${encodeURIComponent(tenantId)}`, {
					headers,
					credentials: 'same-origin'
				});
			} catch {
				return unavailable;
			}
			if (res.status === 401 || res.status === 403 || res.status === 404) return { ok: true, value: null };
			if (!res.ok) return unavailable;

			let body: unknown;
			try {
				body = await res.json();
			} catch {
				return unavailable;
			}
			if (typeof body !== 'object' || body === null) return unavailable;
			const json = body as Record<string, unknown>;
			const shops = Array.isArray(json.shops) ? json.shops : [];
			return {
				ok: true,
				value: {
					tenantId: str(json.tenant_id, tenantId),
					displayName: str(json.display_name),
					status: str(json.status),
					mainShopId: str(json.main_shop_id) || null,
					shops: shops
						.filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
						.map((s) => ({ id: str(s.id), name: str(s.name), status: str(s.status), main: s.main === true }))
				}
			};
		}
	};
}
