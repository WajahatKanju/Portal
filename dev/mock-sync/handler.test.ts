// @vitest-environment node
// Contract check: this mirrors the Go tests in server/sync storefront_test.go.
import { beforeEach, describe, expect, it } from 'vitest';
import { SEED_SHOP_ID, createMock } from './handler';

type Reply = { ok: boolean; data?: Record<string, unknown>; error?: { code: string } };
let mock = createMock();
beforeEach(() => { mock = createMock(); });

const call = (method: string, path: string, body = '', contentType = 'application/json') => {
	const out = mock.handle({ method, path, body, contentType });
	return { status: out.status, json: out.json as Reply };
};
const create = (body: object | string) => call('POST', '/v1/shops', typeof body === 'string' ? body : JSON.stringify(body));

describe('mock sync: storefront contract', () => {
	it('creates, rejects duplicates, reports status', () => {
		const made = create({ name: 'My Shop', domain_type: 'subdomain' });
		expect(made.status).toBe(201);
		expect(made.json.ok).toBe(true);
		expect(made.json.data).toMatchObject({ subdomain: 'my-shop', status: 'pending_dns', storefront_url: 'https://my-shop.portal.test' });
		const id = made.json.data!.shop_id as string;
		expect(id).toHaveLength(36);

		const dup = create({ name: 'My Shop', domain_type: 'subdomain' });
		expect(dup.status).toBe(409);
		expect(dup.json.error?.code).toBe('already_exists');

		expect(call('GET', `/v1/shops/${id}`).json.data).toMatchObject({ linked: false, storefront_url: 'https://my-shop.portal.test' });
		call('POST', '/__mock/link', JSON.stringify({ linked: true }));
		expect(call('GET', `/v1/shops/${id}`).json.data).toMatchObject({ linked: true });
	});

	it('supports custom domains with a null subdomain', () => {
		const made = create({ name: 'A', domain_type: 'custom', domain: 'WWW.MyShop.com' });
		expect(made.status).toBe(201);
		expect(made.json.data).toMatchObject({ subdomain: null, storefront_url: 'https://www.myshop.com' });
	});

	it.each([
		['blank name', { name: ' ', domain_type: 'subdomain' }],
		['unknown domain_type', { name: 'A', domain_type: 'ftp' }],
		['custom without domain', { name: 'A', domain_type: 'custom' }],
		['not JSON', 'nope'],
		['JSON null', 'null']
	])('400 for %s', (_label, body) => {
		const res = create(body);
		expect(res.status).toBe(400);
		expect(res.json.error?.code).toBe('invalid_argument');
	});

	it('404 for malformed and unknown ids, 415 without a JSON content type', () => {
		expect(call('GET', '/v1/shops/not-a-uuid').status).toBe(404);
		expect(call('GET', '/v1/shops/00000000-0000-4000-8000-000000000000').status).toBe(404);
		expect(call('POST', '/v1/shops', '{}', 'text/plain').status).toBe(415);
	});

	it('wraps errors the way sync-client reads them', () => {
		expect(create({ name: '', domain_type: 'subdomain' }).json).toMatchObject({ ok: false, error: { code: 'invalid_argument', message: expect.any(String) } });
	});
});

describe('mock sync: health and test switches', () => {
	it('flips /healthz', () => {
		expect(call('GET', '/healthz').status).toBe(200);
		call('POST', '/__mock/health', JSON.stringify({ up: false }));
		expect(call('GET', '/healthz').status).toBe(503);
		call('POST', '/__mock/health', JSON.stringify({ up: true }));
		expect(call('GET', '/healthz').status).toBe(200);
	});

	it('seeds a fixed shop idempotently', () => {
		const first = call('POST', '/__mock/seed').json.data;
		const second = call('POST', '/__mock/seed').json.data;
		expect(first).toEqual(second);
		expect(first?.shop_id).toBe(SEED_SHOP_ID);
		expect(call('GET', `/v1/shops/${SEED_SHOP_ID}`).status).toBe(200);
	});

	it('reset clears shops and restores health', () => {
		call('POST', '/__mock/seed');
		call('POST', '/__mock/health', JSON.stringify({ up: false }));
		call('POST', '/__mock/reset');
		expect(call('GET', `/v1/shops/${SEED_SHOP_ID}`).status).toBe(404);
		expect(call('GET', '/healthz').status).toBe(200);
	});

	it('404s unknown routes and control actions', () => {
		expect(call('GET', '/nope').status).toBe(404);
		expect(call('POST', '/__mock/nope').status).toBe(404);
	});
});
