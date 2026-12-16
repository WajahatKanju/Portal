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
	it('keeps a remembered session for 24 hours and a plain one for 8, then drops it', () => {
		const clock = { t: Date.parse('2026-12-10T10:00:00Z') };
		edge = createMockEdge({ now: () => clock.t });
		const plainSignIn = signIn(plain);
		const remembered = signIn(plain, { remember: true });
		expect(plainSignIn.headers?.['Set-Cookie']).not.toMatch(/Max-Age/);
		expect(remembered.headers?.['Set-Cookie']).toContain('Max-Age=86400');
		const who = (cookie: string) => edge.handle({ method: 'GET', path: '/v1/sessions/current', cookie }).status;
		expect(who(cookieOf(plainSignIn))).toBe(200);
		clock.t += 9 * 3600_000;
		expect(who(cookieOf(plainSignIn))).toBe(401);
		expect(who(cookieOf(remembered))).toBe(200);
		clock.t += 16 * 3600_000;
		expect(who(cookieOf(remembered))).toBe(401);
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
	const proof = 'a'.repeat(64);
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

	it('issues the production-compatible 32-character hexadecimal code that expires in five minutes', () => {
		const cookie = cookieOf(signIn(plain));
		const res = issue(cookie, mainShop(cookie));
		expect(res.status).toBe(201);
		expect(codeOf(res)).toMatch(/^[a-f0-9]{32}$/);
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

	it('binds a terminal proof idempotently, without a cookie', () => {
		const cookie = cookieOf(signIn(plain));
		const shopId = mainShop(cookie);
		const code = codeOf(issue(cookie, shopId));
		const first = redeem({ claim_code: code, request_secret: proof });
		expect(first).toMatchObject({ status: 200, json: { shop_id: shopId } });
		expect((first.json as { installation_id: string }).installation_id).toHaveLength(36);
		expect(redeem({ claim_code: code, request_secret: proof })).toMatchObject({ status: 200, json: { shop_id: shopId } });
		expect(redeem({ claim_code: code, request_secret: 'b'.repeat(64) })).toMatchObject({ status: 403 });
	});

	it('accepts the code typed in lower case with spaces around it', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		expect(redeem({ claim_code: `  ${code.toLowerCase()} `, request_secret: proof }).status).toBe(200);
	});

	it('refuses an expired code', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		clock.t += CLAIM_TTL_MS + 1;
		expect(redeem({ claim_code: code, request_secret: proof }).status).toBe(410);
	});

	it('still accepts a code right up to its expiry', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		clock.t += CLAIM_TTL_MS;
		expect(redeem({ claim_code: code, request_secret: proof }).status).toBe(200);
	});

	it('404s an unknown code, 400s a bad body, 415s a non-JSON request', () => {
		expect(redeem({ claim_code: 'a'.repeat(32), request_secret: proof }).status).toBe(404);
		expect(redeem({}).status).toBe(400);
		expect(redeem('nope').status).toBe(400);
		expect(redeem({ claim_code: 'a'.repeat(32), request_secret: proof }, 'text/plain').status).toBe(415);
	});

	it('reset forgets issued codes', () => {
		const cookie = cookieOf(signIn(plain));
		const code = codeOf(issue(cookie, mainShop(cookie)));
		edge.handle({ method: 'POST', path: '/__mock/reset' });
		expect(redeem({ claim_code: code, request_secret: proof }).status).toBe(404);
	});
});

// step5: authenticator enrolment
describe('authenticator enrolment', () => {
	const start = (cookie?: string) => post('/v1/mfa/totp/start', {}, { cookie });
	const confirm = (cookie: string | undefined, code: string) => post('/v1/mfa/totp/confirm', { code }, { cookie });
	const current = (cookie: string) => edge.handle({ method: 'GET', path: '/v1/sessions/current', cookie });

	it('needs a session to start', () => {
		expect(start().status).toBe(401);
	});

	it('starts with an otpauth URI that carries a secret', () => {
		const cookie = cookieOf(signIn(plain));
		const res = start(cookie);
		expect(res.status).toBe(200);
		const uri = (res.json as { otpauth_uri: string }).otpauth_uri;
		expect(uri).toMatch(/^otpauth:\/\/totp\//);
		expect(new URL(uri).searchParams.get('secret')).toMatch(/^[A-Z2-7]+$/);
	});

	it('refuses to confirm before enrolment has started', () => {
		const cookie = cookieOf(signIn(plain));
		expect(confirm(cookie, TOTP_CODE).status).toBe(400);
	});

	it('rejects a wrong code with 401 and leaves the session at password level', () => {
		const cookie = cookieOf(signIn(plain));
		start(cookie);
		expect(confirm(cookie, '000000')).toMatchObject({ status: 401, json: { error: 'invalid_credentials' } });
		expect(current(cookie).json).toMatchObject({ assurance: 'password' });
	});

	it('rejects a code that is not six digits with 400', () => {
		const cookie = cookieOf(signIn(plain));
		start(cookie);
		expect(confirm(cookie, '12ab').status).toBe(400);
	});

	it('accepts the right code, upgrades the session and swaps the cookie', () => {
		const old = cookieOf(signIn(plain));
		start(old);
		const res = confirm(old, TOTP_CODE);
		expect(res).toMatchObject({ status: 200, json: { assurance: 'mfa' } });
		const fresh = cookieOf(res);
		expect(fresh).not.toBe(old);
		expect(current(old).status).toBe(401);
		expect(current(fresh).json).toMatchObject({ assurance: 'mfa' });
	});

	it('asks for the authenticator code at the next sign-in once enrolled', () => {
		const cookie = cookieOf(signIn(plain));
		start(cookie);
		confirm(cookie, TOTP_CODE);
		expect(signIn(plain)).toMatchObject({ status: 401, json: { error: 'authenticator_required' } });
		expect(signIn(plain, { totp_code: TOTP_CODE })).toMatchObject({ status: 200, json: { assurance: 'mfa' } });
	});

	it('reset forgets the enrolment', () => {
		const cookie = cookieOf(signIn(plain));
		start(cookie);
		confirm(cookie, TOTP_CODE);
		edge.handle({ method: 'POST', path: '/__mock/reset' });
		expect(signIn(plain).status).toBe(200);
	});
});

// Platform's real route: the tenant is in the path, the body carries only the shop name.
describe('create shop under a tenant', () => {
	const create = (tenantId: string, cookie: string | undefined, body: unknown, key?: string) =>
		edge.handle({
			method: 'POST',
			path: `/v1/tenants/${tenantId}/shops`,
			contentType: 'application/json',
			cookie,
			idempotencyKey: key,
			body: JSON.stringify(body)
		});

	it('needs a session', () => {
		expect(create(plain.tenantId, undefined, { name: 'Corner Shop' }).status).toBe(401);
	});

	it('refuses another business as 403', () => {
		const cookie = cookieOf(signIn(plain));
		expect(create(withTotp.tenantId, cookie, { name: 'Corner Shop' }).status).toBe(403);
	});

	it('creates a shop that then shows on the tenant', () => {
		const cookie = cookieOf(signIn(plain));
		const res = create(plain.tenantId, cookie, { name: 'Corner Shop' });
		expect(res).toMatchObject({ status: 201, json: { name: 'Corner Shop', status: 'active' } });
		const id = (res.json as { shop_id: string }).shop_id;
		const tenant = edge.handle({ method: 'GET', path: `/v1/tenants/${plain.tenantId}`, cookie });
		expect((tenant.json as { shops: { id: string }[] }).shops.map((s) => s.id)).toContain(id);
	});

	it('refuses a taken name with 409', () => {
		const cookie = cookieOf(signIn(plain));
		create(plain.tenantId, cookie, { name: 'Corner Shop' });
		expect(create(plain.tenantId, cookie, { name: 'Corner Shop' }).status).toBe(409);
	});

	it('answers a replayed idempotency key with the same shop', () => {
		const cookie = cookieOf(signIn(plain));
		const key = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
		const first = create(plain.tenantId, cookie, { name: 'Corner Shop' }, key);
		expect(create(plain.tenantId, cookie, { name: 'Corner Shop' }, key)).toEqual(first);
	});

	it('400s a blank name', () => {
		const cookie = cookieOf(signIn(plain));
		expect(create(plain.tenantId, cookie, { name: ' ' }).status).toBe(400);
	});
});

describe('shop catalog (what the Products page reads)', () => {
	const main = (o: (typeof OWNERS)[number]) => `${o.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
	const get = (shop: string, cookie?: string) => edge.handle({ method: 'GET', path: `/v1/shops/${shop}/catalog`, cookie });

	it('needs a session, and only the owner of the shop may read it', () => {
		expect(get(main(plain)).status).toBe(401);
		const cookie = cookieOf(signIn(plain));
		expect(get(main(withTotp), cookie).status).toBe(403);
		expect(get('00000000-0000-4000-8000-0000000000ff', cookie).status).toBe(404);
	});

	it('answers the shape Platform does: items with price, cost, shelf stock and low flags', () => {
		const cookie = cookieOf(signIn(plain));
		const res = get(main(plain), cookie);
		expect(res.status).toBe(200);
		const body = res.json as { items: Record<string, unknown>[]; reported_at: string };
		expect(typeof body.reported_at).toBe('string');
		const tea = body.items.find((i) => i.sku === 'tea')!;
		expect(tea).toMatchObject({ product_id: 'tea', name: 'Green Tea, 100 bags', category: 'Drinks', price_minor: 62000, cost_minor: 49500 });
		expect(typeof tea.on_hand).toBe('number');
		expect(typeof tea.available).toBe('number');
		for (const i of body.items) if (i.low) expect(typeof i.reorder_at).toBe('number');
	});

	it('is readable by the portal parser, so the page shows products instead of an error', async () => {
		const { readFeed } = await import('../../src/lib/inventory/feed');
		const cookie = cookieOf(signIn(plain));
		const feed = readFeed('s', get(main(plain), cookie).json);
		expect(feed.items.length).toBeGreaterThan(10);
		expect(feed.reportedAt).not.toBeNull();
	});
});
