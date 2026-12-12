// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	COOKIE, SHOP_A, SHOP_B, TENANT_A, TENANT_B,
	eventFor, fakeSync, json, ownerOf, realisticSync, scopeBody, snapshot
} from './testing/access-fixtures';

const mocks = vi.hoisted(() => ({ readSnapshot: vi.fn(), loadShopList: vi.fn() }));
vi.mock('../iam/runtime', () => ({ getEdgeUrl: () => 'http://edge.test' }));
vi.mock('./snapshot-server', () => ({ readSnapshot: mocks.readSnapshot }));
vi.mock('./list', () => ({ loadShopList: mocks.loadShopList }));

import { shopDataFor } from './server-access';
import { loadShopView } from './view-load';

beforeEach(() => {
	mocks.readSnapshot.mockReset();
	mocks.readSnapshot.mockResolvedValue(snapshot);
	mocks.loadShopList.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe('horizontal: one business can never read another', () => {
	it("refuses owner A asking for shop B when Sync says no", async () => {
		const sync = realisticSync({ tenant: TENANT_A, assurance: 'mfa' });
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_B);
		expect(result).toMatchObject({ ok: false, status: 403, code: 'forbidden' });
		expect('value' in result).toBe(false);
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
		expect(sync).toHaveBeenCalledTimes(1);
	});

	it("still refuses if Sync answers with another business's scope", async () => {
		fakeSync(() => json(200, scopeBody(TENANT_B, SHOP_B)));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_B);
		expect(result).toMatchObject({ ok: false, status: 403, code: 'forbidden' });
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it('refuses a scope for a different shop than the one asked for', async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_B);
		expect(result).toMatchObject({ ok: false, status: 403, code: 'forbidden' });
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it("serves the owner's own shop and reads exactly the scope Sync granted, with only the owner's cookie", async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A.toUpperCase(), SHOP_A)));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A);
		expect(result.ok).toBe(true);
		expect(mocks.readSnapshot).toHaveBeenCalledWith(
			{ tenant: TENANT_A.toUpperCase(), shop: SHOP_A, stream: 'monitor' },
			COOKIE,
			'http://edge.test',
			{}
		);
	});

	it('sends the shop id as one encoded value and never sends a tenant', async () => {
		const sync = fakeSync(() => json(403));
		const smuggled = `${SHOP_A}&shop=${SHOP_B}`;
		await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), smuggled);
		const [target, init] = sync.mock.calls[0];
		const url = new URL(String(target));
		expect(url.searchParams.getAll('shop')).toEqual([smuggled]);
		expect(url.searchParams.has('tenant')).toBe(false);
		expect((init?.headers as Record<string, string>).Cookie).toBe(COOKIE);
	});
});

describe('vertical: what each kind of session may do', () => {
	it('signed out: 401 and nothing is called', async () => {
		const sync = fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		const result = await shopDataFor(eventFor(null), SHOP_A);
		expect(result).toMatchObject({ ok: false, status: 401, code: 'unauthorized' });
		expect(sync).not.toHaveBeenCalled();
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it('password-only owner: 403 mfa_required, and Sync is never asked', async () => {
		const sync = fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'password')), SHOP_A);
		expect(result).toMatchObject({ ok: false, status: 403, code: 'mfa_required' });
		expect(sync).not.toHaveBeenCalled();
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it('session that Sync says has ended: 401', async () => {
		fakeSync(() => json(401));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A);
		expect(result).toMatchObject({ ok: false, status: 401, code: 'unauthorized' });
	});

	it('MFA owner refused by Sync gets "forbidden", not a misleading authenticator hint', async () => {
		fakeSync(() => json(403));
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A);
		expect(result).toMatchObject({ ok: false, status: 403, code: 'forbidden' });
	});

	it('fails closed when Sync is unreachable or errors', async () => {
		fakeSync(() => {
			throw new Error('connection refused');
		});
		expect(await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A)).toMatchObject({ ok: false, status: 503 });
		fakeSync(() => json(500));
		expect(await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A)).toMatchObject({ ok: false, status: 503 });
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it('fails closed when the live feed does not answer', async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		mocks.readSnapshot.mockResolvedValue(null);
		const result = await shopDataFor(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A);
		expect(result).toMatchObject({ ok: false, status: 503, code: 'unavailable' });
		expect('value' in result).toBe(false);
	});
});

describe('shop pages', () => {
	const mine = { businessName: 'A', shops: [{ id: SHOP_A, name: 'A main', status: 'active', main: true }], failure: null };

	it("404s a shop that is not in the owner's own list, before Sync is contacted", async () => {
		const sync = fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_B)));
		mocks.loadShopList.mockResolvedValue(mine);
		await expect(loadShopView(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_B)).rejects.toMatchObject({ status: 404 });
		expect(sync).not.toHaveBeenCalled();
		expect(mocks.readSnapshot).not.toHaveBeenCalled();
	});

	it("returns the feed for the owner's own shop", async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		mocks.loadShopList.mockResolvedValue(mine);
		const view = await loadShopView(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_A);
		expect(view.shop?.id).toBe(SHOP_A);
		expect(view.feed?.inventory[0]?.sku).toBe('TEE-1');
		expect(view.failure).toBeNull();
	});

	it('when Platform cannot list shops, Sync still decides and a refusal returns no data', async () => {
		fakeSync(() => json(403));
		mocks.loadShopList.mockResolvedValue({ businessName: '', shops: [], failure: 'Platform is down' });
		const view = await loadShopView(eventFor(ownerOf(TENANT_A, 'mfa')), SHOP_B);
		expect(view.feed).toBeNull();
		expect(view.code).toBe('forbidden');
	});

	it('a password-only owner gets the authenticator prompt and no data', async () => {
		fakeSync(() => json(200, scopeBody(TENANT_A, SHOP_A)));
		mocks.loadShopList.mockResolvedValue(mine);
		const view = await loadShopView(eventFor(ownerOf(TENANT_A, 'password')), SHOP_A);
		expect(view.feed).toBeNull();
		expect(view.code).toBe('mfa_required');
	});
});
