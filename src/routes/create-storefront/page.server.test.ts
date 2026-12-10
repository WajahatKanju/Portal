// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/iam/runtime', () => ({ getEdgeUrl: () => 'http://edge' }));
// step2: SvelteKit's real redirect() reaches for `window` under vitest. Same contract, no browser:
// it throws an object with status + location. The real redirect is covered by the Playwright spec.
vi.mock('@sveltejs/kit', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@sveltejs/kit')>();
	return {
		...actual,
		redirect: (status: number, location: string) => {
			throw { status, location };
		}
	};
});
import { actions, load } from './+page.server';

const KEY = '3f6c1c52-8a3e-4c9e-9a53-6d2b1a0f7e11';
const owner = { tenantId: 't1', assurance: 'password' };
const created = {
	shop_id: 's-9',
	name: 'Corner Shop',
	status: 'active',
	storefront_url: 'https://corner-shop.portal.test'
};
const valid = { name: 'Corner Shop', domainType: 'subdomain', customDomain: '', idempotencyKey: KEY };

const request = (fields: Record<string, string>) => {
	const body = new FormData();
	for (const [name, value] of Object.entries(fields)) body.set(name, value);
	return new Request('http://portal.test/create-storefront?/create', {
		method: 'POST',
		headers: { cookie: 'session=1' },
		body
	});
};

type Failure = { status: number; data: { message: string; errors: Record<string, string>; values: unknown } };
const call = (fields: Record<string, string>, who: typeof owner | null = owner) =>
	actions.create({ request: request(fields), locals: { owner: who } } as never);
const run = async (fields: Record<string, string>, who: typeof owner | null = owner) =>
	(await call(fields, who)) as unknown as Failure;

const stubFetch = (status: number, body: unknown) => {
	const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fn);
	return fn;
};

afterEach(() => vi.unstubAllGlobals());

describe('create-storefront load', () => {
	it('hands every page view its own idempotency key', async () => {
		const a = (await load({} as never)) as unknown as { idempotencyKey: string };
		const b = (await load({} as never)) as unknown as { idempotencyKey: string };
		expect(a.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
		expect(a.idempotencyKey).not.toBe(b.idempotencyKey);
	});
});

describe('create-storefront create action', () => {
	it('refuses a signed-out request without calling Platform', async () => {
		const fetchFn = stubFetch(201, created);
		const result = await run(valid, null);
		expect(result.status).toBe(401);
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('creates the shop and redirects to it', async () => {
		const fetchFn = stubFetch(201, created);
		let thrown: unknown = null;
		try {
			await call(valid);
		} catch (failure) {
			thrown = failure;
		}
		expect(thrown).toMatchObject({ status: 303, location: '/shops/s-9' });

		const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://edge/v1/shops');
		expect(init.headers).toMatchObject({ Cookie: 'session=1', 'Idempotency-Key': KEY });
		expect(JSON.parse(String(init.body))).toEqual({ name: 'Corner Shop', domain_type: 'subdomain' });
	});

	it('returns errors and the typed values when the draft is invalid, without calling Platform', async () => {
		const fetchFn = stubFetch(201, created);
		const result = await run({ ...valid, name: '' });
		expect(result.status).toBe(400);
		expect(result.data.errors.name).toBeTruthy();
		expect(result.data.values).toMatchObject({ name: '', domainType: 'subdomain' });
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it('refuses an unknown address type', async () => {
		const fetchFn = stubFetch(201, created);
		const result = await run({ ...valid, domainType: 'ftp' });
		expect(result.status).toBe(400);
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it.each(['', 'nope'])('refuses the idempotency key %j', async (key) => {
		const fetchFn = stubFetch(201, created);
		const result = await run({ ...valid, idempotencyKey: key });
		expect(result.status).toBe(400);
		expect(result.data.message).toContain('Reload');
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it("passes Platform's refusal through and keeps what the owner typed", async () => {
		stubFetch(409, { error: 'already_exists', message: 'taken' });
		const result = await run(valid);
		expect(result.status).toBe(409);
		expect(result.data.message).toContain('already taken');
		expect(result.data.values).toMatchObject({ name: 'Corner Shop' });
	});
});
