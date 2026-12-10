import { beforeEach, describe, expect, it } from 'vitest';
import { COOKIE_NAME, createMockEdge, OWNERS, PASSWORD, TOTP_CODE } from './handler';

const [plain, withTotp] = OWNERS;
let edge = createMockEdge();
beforeEach(() => {
	edge = createMockEdge();
});

const post = (path: string, body: unknown, extra: { cookie?: string; contentType?: string } = {}) =>
	edge.handle({
		method: 'POST',
		path,
		contentType: extra.contentType ?? 'application/json',
		cookie: extra.cookie,
		body: JSON.stringify(body)
	});

const signIn = (o: (typeof OWNERS)[number], extra: Record<string, unknown> = {}) =>
	post('/v1/sign-in', { tenant_id: o.tenantId, phone: o.phone, password: PASSWORD, ...extra });

const cookieOf = (res: { headers?: Record<string, string> }) => (res.headers?.['Set-Cookie'] ?? '').split(';')[0];

describe('tenant-by-phone', () => {
	const lookup = (phone: string) =>
		edge.handle({ method: 'GET', path: '/pos/v1/tenant-by-phone', query: `phone=${encodeURIComponent(phone)}` });

	it('resolves a known owner', () => {
		expect(lookup(plain.phone)).toMatchObject({ status: 200, json: { tenant_id: plain.tenantId } });
	});
	it('404s an unknown number and 400s a malformed one', () => {
		expect(lookup('+923009999999').status).toBe(404);
		expect(lookup('0300').status).toBe(400);
	});
});

describe('sign-in', () => {
	it('signs in and sets an http-only strict cookie', () => {
		const res = signIn(plain);
		expect(res.status).toBe(200);
		expect(res.headers?.['Set-Cookie']).toMatch(new RegExp(`^${COOKIE_NAME}=.+HttpOnly.+SameSite=Strict`));
		expect(res.json).toMatchObject({ step_up_required: false, assurance: 'password' });
	});
	it('requires JSON', () => {
		expect(post('/v1/sign-in', {}, { contentType: 'text/plain' }).status).toBe(415);
	});
	it('rejects a wrong password and a wrong tenant the same way', () => {
		const wrongPw = post('/v1/sign-in', { tenant_id: plain.tenantId, phone: plain.phone, password: 'nope' });
		const wrongTenant = post('/v1/sign-in', { tenant_id: withTotp.tenantId, phone: plain.phone, password: PASSWORD });
		expect(wrongPw).toEqual(wrongTenant);
		expect(wrongPw).toMatchObject({ status: 401, json: { error: 'invalid_credentials' } });
	});
	it('asks for the authenticator code, then accepts it', () => {
		expect(signIn(withTotp)).toMatchObject({ status: 401, json: { error: 'authenticator_required' } });
		expect(signIn(withTotp, { totp_code: '000000' }).status).toBe(401);
		const ok = signIn(withTotp, { totp_code: TOTP_CODE });
		expect(ok).toMatchObject({ status: 200, json: { assurance: 'mfa' } });
	});
	it('locks after repeated failures until reset', () => {
		for (let i = 0; i < 5; i++) post('/v1/sign-in', { tenant_id: plain.tenantId, phone: plain.phone, password: 'x' });
		expect(signIn(plain)).toMatchObject({ status: 429, json: { error: 'try_again' } });
		edge.handle({ method: 'POST', path: '/__mock/reset' });
		expect(signIn(plain).status).toBe(200);
	});
});

describe('session', () => {
	it('is 401 without a cookie and 200 with one', () => {
		expect(edge.handle({ method: 'GET', path: '/v1/sessions/current' }).status).toBe(401);
		const cookie = cookieOf(signIn(plain));
		expect(edge.handle({ method: 'GET', path: '/v1/sessions/current', cookie })).toMatchObject({
			status: 200,
			json: { tenant_id: plain.tenantId, assurance: 'password' }
		});
	});
	it('logout ends the session and clears the cookie', () => {
		const cookie = cookieOf(signIn(plain));
		const out = edge.handle({ method: 'POST', path: '/v1/sessions/logout', cookie });
		expect(out.status).toBe(204);
		expect(out.headers?.['Set-Cookie']).toContain('Max-Age=0');
		expect(edge.handle({ method: 'GET', path: '/v1/sessions/current', cookie }).status).toBe(401);
	});
});

describe('tenant', () => {
	it('needs a session and only shows your own tenant', () => {
		const get = (id: string, cookie?: string) => edge.handle({ method: 'GET', path: `/v1/tenants/${id}`, cookie });
		expect(get(plain.tenantId).status).toBe(401);
		const cookie = cookieOf(signIn(plain));
		expect(get(plain.tenantId, cookie)).toMatchObject({
			status: 200,
			json: { display_name: 'Mock General Store', shops: [{ main: true }] }
		});
		expect(get(withTotp.tenantId, cookie).status).toBe(403);
	});
});

// step1: shop creation through Platform (POST /v1/shops)
describe('create shop', () => {
	const create = (cookie: string | undefined, body: unknown, key?: string, contentType = 'application/json') =>
		edge.handle({
			method: 'POST',
			path: '/v1/shops',
			contentType,
			cookie,
			idempotencyKey: key,
			body: JSON.stringify(body)
		});
	const draft = { name: 'Corner Shop', domain_type: 'subdomain' };
	const tenantShops = (cookie: string) =>
		(edge.handle({ method: 'GET', path: `/v1/tenants/${plain.tenantId}`, cookie }).json as {
			shops: { id: string; name: string }[];
		}).shops;

	it('needs a session', () => {
		expect(create(undefined, draft).status).toBe(401);
	});

	it('creates a shop that then shows on the tenant', () => {
		const cookie = cookieOf(signIn(plain));
		const res = create(cookie, draft);
		expect(res).toMatchObject({
			status: 201,
			json: { name: 'Corner Shop', status: 'active', storefront_url: 'https://corner-shop.portal.test' }
		});
		const id = (res.json as { shop_id: string }).shop_id;
		expect(tenantShops(cookie).map((s) => s.id)).toContain(id);
	});

	it('refuses a taken address with 409', () => {
		const cookie = cookieOf(signIn(plain));
		create(cookie, draft);
		expect(create(cookie, draft)).toMatchObject({ status: 409, json: { error: 'already_exists' } });
	});

	it('answers a replayed idempotency key with the same shop and creates nothing new', () => {
		const cookie = cookieOf(signIn(plain));
		const key = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
		const first = create(cookie, draft, key);
		const second = create(cookie, draft, key);
		expect(second).toEqual(first);
		expect(tenantShops(cookie)).toHaveLength(2); // the main shop + one new
	});

	it.each([
		['blank name', { name: ' ', domain_type: 'subdomain' }],
		['unknown domain_type', { name: 'A', domain_type: 'ftp' }],
		['custom without domain', { name: 'A', domain_type: 'custom' }]
	])('400 for %s', (_label, body) => {
		const cookie = cookieOf(signIn(plain));
		expect(create(cookie, body).status).toBe(400);
	});

	it('requires JSON', () => {
		const cookie = cookieOf(signIn(plain));
		expect(create(cookie, draft, undefined, 'text/plain').status).toBe(415);
	});

	it('reset forgets created shops and frees their addresses', () => {
		const cookie = cookieOf(signIn(plain));
		create(cookie, draft);
		edge.handle({ method: 'POST', path: '/__mock/reset' });
		const again = cookieOf(signIn(plain));
		expect(create(again, draft).status).toBe(201);
	});
});

// step3: one-time POS claim codes
import { CLAIM_TTL_MS } from './handler';

describe('claim codes', () => {
	const clock = { t: 0 };
	beforeEach(() => {
		clock.t = Date.parse('2026-12-10T10:00:00Z');
		edge = createMockEdge({ now: () => clock.t });
	});

	const shopsOf = (cookie: string) =>
		(edge.handle({ method: 'GET', path: `/v1/tenants/${plain.tenantId}`, cookie }).json as {
			shops: { id: string; main: boolean }[];
		}).shops;
	const mainShop = (cookie: string) => shopsOf(cookie).find((s) => s.main)!.id;
	const issue = (cookie: string | undefined, shopId: string) =>
		edge.handle({ method: 'POST', path: `/v1/shops/${shopId}/installation-claim-codes`, cookie });
	const redeem = (body: unknown, contentType = 'application/json') =>
		edge.handle({
			method: 'POST',
			path: '/v1/installations/redeem-claim-code',
			contentType,
			body: typeof body === 'string' ? body : JSON.stringify(body)
		});
	const codeOf = (res: { json?: unknown }) => (res.json as { claim_code: string }).claim_code;

	it('needs a session to issue a code', () => {
		expect(issue(undefined, 'whatever').status).toBe(401);
	});

	it('404s an unknown shop and 403s a shop that belongs to another business', () => {
		const cookie = cookieOf(signIn(plain));
		expect(issue(cookie, '00000000-0000-4000-8000-000000000000').status).toBe(404);
		const othersMain = `${withTotp.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
		expect(issue(cookie, othersMain)).toMatchObject({ status: 403, json: { error: 'forbidden' } });
	});

	it('issues a readable code that expires in five minutes', () => {
		const cookie = cookieOf(signIn(plain));
		const res = issue(cookie, mainShop(cookie));
		expect(res.status).toBe(201);
		expect(codeOf(res)).toMatch(/^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
		expect((res.json as { expires_at: string }).expires_at).toBe(new Date(clock.t + CLAIM_TTL_MS).toISOString());
	});

	it('works for a shop created through Platform too', () => {
		const cookie = cookieOf(signIn(plain));
		const made = edge.handle({
			method: 'POST',
			path: '/v1/shops',
			contentType: 'application/json',
			cookie,
			body: JSON.stringify({ name: 'Second Shop', domain_type: 'subdomain' })
		});
		const id = (made.json as { shop_id: string }).shop_id;
		expect(issue(cookie, id).status).toBe(201);
	});

	it('redeems once, without a cookie, and the shop id comes back', () => {
		const cookie = cookieOf(signIn(plain));
		const shopId = mainShop(cookie);
		const code = codeOf(issue(cookie, shopId));
		const first = redeem({ claim_code: code });
		expect(first).toMatchObject({ status: 200, json: { shop_id: shopId } });
		expect((first.json as { installation_id: string }).installation_id).toHaveLength(36);
		expect(redeem({ claim_code: code })).toMatchObject({ status: 410, json: { error: 'gone' } });
	});

	it('accepts the code typed in lower case with spaces around it', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		expect(redeem({ claim_code: `  ${code.toLowerCase()} ` }).status).toBe(200);
	});

	it('refuses an expired code', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		clock.t += CLAIM_TTL_MS + 1;
		expect(redeem({ claim_code: code }).status).toBe(410);
	});

	it('still accepts a code right up to its expiry', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		clock.t += CLAIM_TTL_MS;
		expect(redeem({ claim_code: code }).status).toBe(200);
	});

	it('404s an unknown code, 400s a bad body, 415s a non-JSON request', () => {
		expect(redeem({ claim_code: 'AAA-AAA-AAA' }).status).toBe(404);
		expect(redeem({}).status).toBe(400);
		expect(redeem('nope').status).toBe(400);
		expect(redeem({ claim_code: 'x' }, 'text/plain').status).toBe(415);
	});

	it('reset forgets issued codes', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		edge.handle({ method: 'POST', path: '/__mock/reset' });
		expect(redeem({ claim_code: code }).status).toBe(404);
	});
});
