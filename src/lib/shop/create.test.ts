// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createShopViaPlatform, isIdempotencyKey, newIdempotencyKey } from './create';

const KEY = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
const draft = { name: ' Corner Shop ', domainType: 'subdomain' as const, customDomain: '' };
const reply = (status: number, body: unknown) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const never = () => vi.fn() as unknown as typeof fetch;

describe('createShopViaPlatform', () => {
	it('posts the draft with the cookie and an idempotency key, then returns the shop', async () => {
		const fetchFn = reply(201, {
			shop_id: 's-1',
			name: 'Corner Shop',
			status: 'active',
			storefront_url: 'https://corner-shop.portal.test'
		});
		const result = await createShopViaPlatform(draft, KEY, 'session=1', 'http://edge/', fetchFn);

		expect(result).toEqual({
			ok: true,
			shop: { shopId: 's-1', name: 'Corner Shop', status: 'active', storefrontUrl: 'https://corner-shop.portal.test' }
		});
		const [url, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(url).toBe('http://edge/v1/shops');
		expect(init?.method).toBe('POST');
		expect(init?.headers).toMatchObject({
			Cookie: 'session=1',
			'Idempotency-Key': KEY,
			'Content-Type': 'application/json'
		});
		expect(JSON.parse(String(init?.body))).toEqual({ name: 'Corner Shop', domain_type: 'subdomain' });
		expect(init?.signal).toBeInstanceOf(AbortSignal);
	});

	it('sends a normalized custom domain', async () => {
		const fetchFn = reply(201, { shop_id: 's-1' });
		await createShopViaPlatform(
			{ name: 'A', domainType: 'custom', customDomain: ' WWW.A.com ' },
			KEY,
			'c',
			'http://edge',
			fetchFn
		);
		const [, init] = vi.mocked(fetchFn).mock.calls[0];
		expect(JSON.parse(String(init?.body))).toEqual({ name: 'A', domain_type: 'custom', domain: 'www.a.com' });
	});

	it('accepts the { data } envelope and an id field', async () => {
		const fetchFn = reply(201, {
			ok: true,
			data: { id: 's-2', name: 'N', status: 'active', storefront_url: 'https://n.test' }
		});
		const result = await createShopViaPlatform(draft, KEY, 'c', 'http://edge', fetchFn);
		expect(result).toMatchObject({ ok: true, shop: { shopId: 's-2', name: 'N' } });
	});

	it('falls back to the typed name and no url when Platform sends only an id', async () => {
		const result = await createShopViaPlatform(draft, KEY, 'c', 'http://edge', reply(201, { shop_id: 's-3' }));
		expect(result).toEqual({
			ok: true,
			shop: { shopId: 's-3', name: 'Corner Shop', status: '', storefrontUrl: null }
		});
	});

	it('does not call Platform for an invalid draft', async () => {
		const fetchFn = never();
		const blank = await createShopViaPlatform({ ...draft, name: '  ' }, KEY, 'c', 'http://edge', fetchFn);
		const badDomain = await createShopViaPlatform(
			{ name: 'A', domainType: 'custom', customDomain: 'https://nope' },
			KEY,
			'c',
			'http://edge',
			fetchFn
		);
		expect(blank).toMatchObject({ ok: false, status: 400 });
		expect(badDomain).toMatchObject({ ok: false, status: 400 });
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it.each(['', 'nope', '123'])('does not call Platform with the idempotency key %j', async (key) => {
		const fetchFn = never();
		const result = await createShopViaPlatform(draft, key, 'c', 'http://edge', fetchFn);
		expect(result).toMatchObject({ ok: false, status: 400 });
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it.each([
		[400, 400, 'bad name'],
		[401, 401, 'session ended'],
		[403, 403, 'authenticator'],
		[409, 409, 'already taken'],
		[429, 429, 'Too many'],
		[500, 502, 'Platform had a problem'],
		[404, 502, 'not available']
	])('maps Platform %i to %i', async (status, expected, text) => {
		const result = await createShopViaPlatform(
			draft,
			KEY,
			'c',
			'http://edge',
			reply(status, { error: 'x', message: 'bad name' })
		);
		expect(result).toMatchObject({ ok: false, status: expected });
		expect(!result.ok && result.message).toContain(text);
	});

	it('reads sync-style error bodies', async () => {
		const result = await createShopViaPlatform(
			draft,
			KEY,
			'c',
			'http://edge',
			reply(400, { ok: false, error: { code: 'invalid_argument', message: 'nope' } })
		);
		expect(result).toMatchObject({ ok: false, status: 400, message: 'nope' });
	});

	it('rejects a success reply without a shop id', async () => {
		const result = await createShopViaPlatform(draft, KEY, 'c', 'http://edge', reply(201, {}));
		expect(result).toMatchObject({ ok: false, status: 502 });
	});

	it('reports an unreachable Platform as 503', async () => {
		const down = vi.fn(async () => {
			throw new TypeError('connection refused');
		}) as unknown as typeof fetch;
		expect(await createShopViaPlatform(draft, KEY, 'c', 'http://edge', down)).toMatchObject({
			ok: false,
			status: 503
		});
	});

	it('tells the owner to check My shops after a timeout, because the shop may exist', async () => {
		const slow = vi.fn(async () => {
			throw new DOMException('timed out', 'TimeoutError');
		}) as unknown as typeof fetch;
		const result = await createShopViaPlatform(draft, KEY, 'c', 'http://edge', slow);
		expect(result).toMatchObject({ ok: false, status: 504 });
		expect(!result.ok && result.message).toContain('My shops');
	});
});

describe('idempotency keys', () => {
	it('generates valid, distinct keys', () => {
		const a = newIdempotencyKey();
		expect(isIdempotencyKey(a)).toBe(true);
		expect(newIdempotencyKey()).not.toBe(a);
	});
	it('rejects anything else', () => {
		expect(isIdempotencyKey('nope')).toBe(false);
		expect(isIdempotencyKey(undefined)).toBe(false);
		expect(isIdempotencyKey(null)).toBe(false);
	});
});
