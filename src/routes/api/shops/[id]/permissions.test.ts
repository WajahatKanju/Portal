// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Owner } from '../../../../lib/auth/types';
import {
	COOKIE, SHOP_A, SHOP_B, TENANT_A, TENANT_B,
	eventFor, fakeSync, json, ownerOf, realisticSync, scopeBody, snapshot
} from '../../../../lib/shop/testing/access-fixtures';

const mocks = vi.hoisted(() => ({ readSnapshot: vi.fn() }));
vi.mock('../../../../lib/iam/runtime', () => ({ getEdgeUrl: () => 'http://edge.test' }));
vi.mock('../../../../lib/shop/snapshot-server', () => ({ readSnapshot: mocks.readSnapshot }));

import { GET as getData } from './data/+server';
import { GET as getInventory, POST as adjustStock } from './inventory/+server';
import { GET as getOrders } from './orders/+server';
import { GET as getOrder } from './orders/[orderId]/+server';
import { GET as getSummary } from './summary/+server';
import { GET as listStaff } from './staff/+server';
import { PATCH as setActive } from './staff/[staffId]/+server';
import { POST as resetPin } from './staff/[staffId]/reset-pin/+server';

type Handler = (event: never) => Response | Promise<Response>;
type Case = [name: string, handler: Handler, params: Record<string, string>];

const ask = (handler: Handler, owner: Owner | null, params: Record<string, string>) =>
	Promise.resolve(
		handler({ ...eventFor(owner), params, url: new URL('http://portal.test/api') } as never)
	);

beforeEach(() => {
	mocks.readSnapshot.mockReset();
	mocks.readSnapshot.mockResolvedValue(snapshot);
});
afterEach(() => vi.unstubAllGlobals());

const reads: Case[] = [
	['data', getData, {}],
	['inventory', getInventory, {}],
	['orders', getOrders, {}],
	['order', getOrder, { orderId: 'ORDER-1' }],
	['summary', getSummary, {}]
];

describe.each(reads)('GET %s', (_name, handler, extra) => {
	const params = (shop: string) => ({ id: shop, ...extra });
	const leaks = (text: string) => /TEE-1|ORDER-1|PKR/.test(text);

	it('signed out: 401, no data, never cached', async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		const res = await ask(handler, null, params(SHOP_A));
		expect(res.status).toBe(401);
		expect(leaks(await res.text())).toBe(false);
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});

	it('password-only owner: 403 mfa_required, Sync is never asked', async () => {
		const sync = fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		const res = await ask(handler, ownerOf(TENANT_A, 'password'), params(SHOP_A));
		expect(res.status).toBe(403);
		const text = await res.text();
		expect(JSON.parse(text).error.code).toBe('mfa_required');
		expect(leaks(text)).toBe(false);
		expect(sync).not.toHaveBeenCalled();
	});

	it("another business's owner (even with MFA): 403, no data", async () => {
		realisticSync({ tenant: TENANT_B, assurance: 'mfa' });
		const res = await ask(handler, ownerOf(TENANT_B, 'mfa'), params(SHOP_A));
		expect(res.status).toBe(403);
		expect(leaks(await res.text())).toBe(false);
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it('own shop with MFA: 200 for that shop only, never cached', async () => {
		realisticSync({ tenant: TENANT_A, assurance: 'mfa' });
		const res = await ask(handler, ownerOf(TENANT_A, 'mfa'), params(SHOP_A));
		expect(res.status).toBe(200);
		expect((await res.json()).shopId).toBe(SHOP_A);
		expect(res.headers.get('cache-control')).toBe('private, no-store');
	});
});

const writes: Case[] = [
	['list staff', listStaff, { id: SHOP_A }],
	['reset PIN', resetPin, { id: SHOP_A, staffId: 'staff-1' }],
	['enable or disable staff', setActive, { id: SHOP_A, staffId: 'staff-1' }],
	['adjust stock', adjustStock, { id: SHOP_A }]
];

describe.each(writes)('management route: %s', (_name, handler, params) => {
	it('signed out: 401 and Platform is never called', async () => {
		const upstream = fakeSync(() => json(200, {}));
		const res = await ask(handler, null, params);
		expect(res.status).toBe(401);
		expect(upstream).not.toHaveBeenCalled();
	});

	it('password-only owner: 403 mfa_required and Platform is never called', async () => {
		const upstream = fakeSync(() => json(200, {}));
		const res = await ask(handler, ownerOf(TENANT_A, 'password'), params);
		expect(res.status).toBe(403);
		expect((await res.json()).error.code).toBe('mfa_required');
		expect(upstream).not.toHaveBeenCalled();
	});
});

describe('management route: Platform stays the authority', () => {
	it("passes an MFA owner through with only the owner's cookie, and relays Platform's refusal", async () => {
		const upstream = fakeSync(() => json(403, { message: 'not your shop' }));
		const res = await ask(listStaff, ownerOf(TENANT_B, 'mfa'), { id: SHOP_A });
		expect(res.status).toBe(403);
		expect(upstream).toHaveBeenCalledTimes(1);
		const [target, init] = upstream.mock.calls[0];
		expect(String(target)).toBe(`http://edge.test/pos/v1/portal/shops/${SHOP_A}/staff`);
		expect((init?.headers as Record<string, string>).Cookie).toBe(COOKIE);
	});
});
