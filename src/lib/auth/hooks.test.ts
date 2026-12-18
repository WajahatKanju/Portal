// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { attachOwner, guardRequest, markPrivate, readOwner } from './hooks';

const owner = {
	tenantId: 't-1',
	assurance: 'mfa',
	emailVerificationRequired: false,
	accountRecoveryEnabled: false
};
const event = (path: string, who: typeof owner | null) => ({
	url: new URL(`http://portal.test${path}`),
	locals: { owner: who }
});
const json = (status: number, body: unknown = {}) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('readOwner', () => {
	it('does not call IAM for a visitor without cookies', async () => {
		const fetchFn = vi.fn();
		expect(await readOwner('', 'http://edge', fetchFn as unknown as typeof fetch)).toBeNull();
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('forwards the cookie to the edge and returns the owner', async () => {
		const fetchFn = vi.fn(async () => json(200, { tenant_id: 't-1', assurance: 'mfa' }));
		const out = await readOwner('__Host-iam-session=abc', 'http://edge', fetchFn as unknown as typeof fetch);
		expect(out).toEqual(owner);
		const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://edge/v1/sessions/current');
		expect((init.headers as Record<string, string>).Cookie).toBe('__Host-iam-session=abc');
	});

	it('treats an expired session as signed out', async () => {
		const fetchFn = vi.fn(async () => json(401, { error: 'unauthorized' }));
		expect(await readOwner('x=1', 'http://edge', fetchFn as unknown as typeof fetch)).toBeNull();
	});

	it('does not crash the request when IAM is unreachable, and gives no owner', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const fetchFn = vi.fn(async () => {
			throw new TypeError('connection refused');
		});
		expect(await readOwner('x=1', 'http://edge', fetchFn as unknown as typeof fetch)).toBeNull();
		expect(warn).toHaveBeenCalled();
		warn.mockRestore();
	});
});

describe('a slow or broken IAM', () => {
	it('is not a sign-out: the owner is told to wait, not sent to the login page', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const down = vi.fn(async () => json(503)) as unknown as typeof fetch;
		const e = { request: new Request('http://portal.test/shops', { headers: { cookie: 'a=1-never-seen' } }), locals: { owner: null } as App.Locals };
		await attachOwner(e, 'http://edge', down);
		expect(e.locals.authUnavailable).toBe(true);
		const res = guardRequest({ url: new URL('http://portal.test/shops'), locals: e.locals });
		expect(res?.status).toBe(503);
		expect(res?.headers.get('location')).toBeNull();
		// A public page is still served.
		expect(guardRequest({ url: new URL('http://portal.test/'), locals: e.locals })).toBeNull();
		warn.mockRestore();
	});

	it('remembers who a cookie belongs to for a moment, and rides out a short outage', async () => {
		const { readOwnerState, forgetOwners } = await import('./hooks');
		forgetOwners();
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		let t = 1_000_000;
		const ok = vi.fn(async () => json(200, { tenant_id: 't-1', assurance: 'mfa' }));
		expect(await readOwnerState('c=rides', 'http://edge', ok as unknown as typeof fetch, () => t)).toMatchObject({ state: 'signed_in' });
		t += 5_000;
		expect(await readOwnerState('c=rides', 'http://edge', ok as unknown as typeof fetch, () => t)).toMatchObject({ state: 'signed_in' });
		expect(ok).toHaveBeenCalledTimes(1);
		const down = vi.fn(async () => json(503)) as unknown as typeof fetch;
		t += 60_000;
		expect(await readOwnerState('c=rides', 'http://edge', down, () => t)).toMatchObject({ state: 'signed_in' });
		t += 11 * 60_000;
		expect(await readOwnerState('c=rides', 'http://edge', down, () => t)).toEqual({ state: 'unavailable' });
		// IAM saying "not signed in" is final and forgets them.
		const gone = vi.fn(async () => json(401)) as unknown as typeof fetch;
		expect(await readOwnerState('c=rides', 'http://edge', gone, () => t)).toEqual({ state: 'signed_out' });
		forgetOwners();
		warn.mockRestore();
	});
});

describe('attachOwner', () => {
	it('sets locals.owner from the request cookie', async () => {
		const locals: App.Locals = { owner: null };
		const request = new Request('http://portal.test/dashboard', { headers: { cookie: 'a=b' } });
		const fetchFn = vi.fn(async () => json(200, { tenant_id: 't-1', assurance: 'mfa' }));
		await attachOwner({ request, locals }, 'http://edge', fetchFn as unknown as typeof fetch);
		expect(locals.owner).toEqual(owner);
	});
});

describe('guardRequest', () => {
	it('answers a signed-out dashboard visit with a 303 to login', () => {
		const res = guardRequest(event('/dashboard?x=1', null));
		expect(res?.status).toBe(303);
		expect(res?.headers.get('location')).toBe(`/login?next=${encodeURIComponent('/dashboard?x=1')}`);
		expect(res?.headers.get('cache-control')).toContain('no-store');
	});

	it('lets signed-in and public requests continue', () => {
		expect(guardRequest(event('/dashboard', owner))).toBeNull();
		expect(guardRequest(event('/', null))).toBeNull();
	});

	it('moves a signed-in owner off the login page', () => {
		const res = guardRequest(event('/login?next=%2Fcreate-storefront', owner));
		expect(res?.headers.get('location')).toBe('/create-storefront');
	});
});

describe('markPrivate', () => {
	it('sets no-store on private pages only', () => {
		expect(markPrivate('/dashboard', new Response('x')).headers.get('cache-control')).toBe('private, no-store');
		expect(markPrivate('/login', new Response('x')).headers.get('cache-control')).toBe('private, no-store');
		expect(markPrivate('/', new Response('x')).headers.get('cache-control')).toBeNull();
	});
});
