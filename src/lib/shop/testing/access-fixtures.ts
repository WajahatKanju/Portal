/** Shared fakes for the permission tests: two businesses, one fake Sync, one fake owner session. */
import { vi } from 'vitest';
import type { Owner } from '../../auth/types';
import type { MonitorSnapshot } from '../monitor';

export const TENANT_A = 'a1111111-1111-4111-8111-111111111111';
export const TENANT_B = 'b2222222-2222-4222-8222-222222222222';
export const SHOP_A = 'a1000000-0000-4000-8000-000000000001';
export const SHOP_B = 'b2000000-0000-4000-8000-000000000001';
export const COOKIE = 'mock-iam-session=session-of-the-owner';

export const ownerOf = (tenantId: string, assurance: 'password' | 'mfa'): Owner =>
	({ tenantId, assurance }) as unknown as Owner;

export function eventFor(owner: Owner | null, cookie = COOKIE) {
	return {
		locals: { owner } as App.Locals,
		request: new Request('http://portal.test/', { headers: { cookie } })
	};
}

export const json = (status: number, body: unknown = {}) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const scopeBody = (tenant: string, shop: string) => ({
	ok: true,
	data: { tenant, shop, stream: 'monitor' }
});

type Answer = (url: URL, init?: RequestInit) => Response | Promise<Response>;

/** Replaces global fetch. Returns the mock so a test can see what was (not) called. */
export function fakeSync(answer: Answer) {
	const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
		answer(new URL(String(input)), init)
	);
	vi.stubGlobal('fetch', mock);
	return mock;
}

/** Sync as it really behaves: scope only for the session's own business, and only with MFA. */
export function realisticSync(session: { tenant: string; assurance: 'password' | 'mfa' }) {
	const shops: Record<string, string> = { [SHOP_A]: TENANT_A, [SHOP_B]: TENANT_B };
	return fakeSync((url) => {
		const shop = url.searchParams.get('shop') ?? '';
		if (session.assurance !== 'mfa' || shops[shop] !== session.tenant) {
			return json(403, { ok: false, error: { code: 'permission_denied' } });
		}
		return json(200, scopeBody(session.tenant, shop));
	});
}

export const snapshot: MonitorSnapshot = {
	status: 'live',
	stock: [{ sku: 'TEE-1', location: 'shop-1', onHand: '4', reserved: '0', available: '4', name: 'Tee' }],
	recentSales: [{ orderId: 'ORDER-1', currency: 'PKR', totalMinor: '1000', occurredAt: '2026-12-12T09:00:00Z' }],
	catalog: [],
	recentNotifications: [],
	expenses: [],
	treasury: null,
	totalsMinor: { PKR: '1000' },
	lastSeenAt: '2026-12-12T09:59:00Z',
	asOf: '2026-12-12T10:00:00Z'
};
