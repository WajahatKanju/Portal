// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { describeAnswer, describeOutcome, freshness, issueControl, loadControl, parseIssue } from './control';

const reply = (status: number, body: unknown) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};
const valid = { kind: 'pricing.set_base_price', f_sku: 'A', f_location: 's', f_unit_price_minor: '5', key: 'form-key-0001', expiresInHours: '0' };
const TILL = '123e4567-e89b-12d3-a456-426614174000';

describe('parseIssue', () => {
	it('accepts a known kind with a JSON object and normalises it', () => {
		const r = parseIssue(form({ ...valid, important: 'on' }));
		expect(r).toMatchObject({ ok: true, value: { kind: 'pricing.set_base_price', important: true } });
	});

	it.each([
		['an unknown kind', { kind: 'db.drop' }],
		['a missing field', { f_sku: '' }],
		['a price that is not a whole number', { f_unit_price_minor: '4.5' }],
		['a price in words', { f_unit_price_minor: 'five' }],
		['advanced details that are not JSON', { kind: 'policy.edit', payload: '{nope' }],
		['advanced details that are an array', { kind: 'policy.edit', payload: '[1]' }],
		['one till without choosing it', { scope: 'till', target: '' }],
		['one till with an odd id', { scope: 'till', target: 'x; drop' }],
		['a negative expiry', { expiresInHours: '-1' }],
		['an expiry past 30 days', { expiresInHours: '721' }],
		['a missing form key', { key: '' }],
		['a form key with odd characters', { key: 'bad key!' }]
	])('refuses %s with a plain message and sends nothing', (_name, bad) => {
		const r = parseIssue(form({ ...valid, ...bad }));
		expect(r.ok).toBe(false);
		expect(!r.ok && r.status).toBe(400);
	});

	it('builds each kind\'s details from its fields, as numbers where they are numbers', () => {
		expect(parseIssue(form(valid))).toMatchObject({ ok: true, value: { body: { sku: 'A', location: 's', unit_price_minor: 5 } } });
		const setting = parseIssue(form({ kind: 'settings.put', f_setting: 'AbsoluteMinProfitMinor', f_value: '250', key: 'form-key-0001', expiresInHours: '0' }));
		expect(setting).toMatchObject({ ok: true, value: { body: { settings: { AbsoluteMinProfitMinor: 250 } } } });
		const pin = parseIssue(form({ kind: 'iam.person.change_pin', f_identity_id: 'p1', f_pin: '5921', key: 'form-key-0001', expiresInHours: '0' }));
		expect(pin).toMatchObject({ ok: true, value: { body: { identity_id: 'p1', pin: '5921' } } });
		expect(parseIssue(form({ kind: 'iam.person.change_pin', f_identity_id: 'p1', f_pin: '12', key: 'form-key-0001', expiresInHours: '0' })).ok).toBe(false);
	});

	it('takes whole documents as advanced JSON', () => {
		const r = parseIssue(form({ kind: 'policy.edit', payload: '{"expected_version":0,"document":{}}', key: 'form-key-0001', expiresInHours: '0' }));
		expect(r).toMatchObject({ ok: true, value: { body: { expected_version: 0, document: {} } } });
	});

	it('does not let an unlockable kind be marked important', () => {
		const r = parseIssue(form({ kind: 'inventory.set_stock_to', f_sku: 'A', f_location: 's', f_quantity: '3', key: 'form-key-0001', expiresInHours: '0', important: 'on' }));
		expect(r).toMatchObject({ ok: true, value: { important: false } });
	});

	it('knows where the order goes', () => {
		expect(parseIssue(form(valid))).toMatchObject({ value: { target: '', everywhere: false } });
		expect(parseIssue(form({ ...valid, scope: 'till', target: TILL }))).toMatchObject({ value: { target: TILL, everywhere: false } });
		expect(parseIssue(form({ ...valid, scope: 'business' }))).toMatchObject({ value: { target: '', everywhere: true } });
	});

	it('treats an unticked box as not important', () => {
		expect(parseIssue(form(valid))).toMatchObject({ ok: true, value: { important: false } });
	});
});

describe('issueControl', () => {
	const must = (extra: Record<string, string> = {}) => {
		const parsed = parseIssue(form({ ...valid, ...extra }));
		if (!parsed.ok) throw new Error('setup');
		return parsed.value;
	};

	it('posts the order with the cookie and the idempotency key, in seconds', async () => {
		const f = reply(201, { id: 'c1', seq: 4, kind: 'pricing.set_base_price' });
		const r = await issueControl('shop 1', 't1', must({ expiresInHours: '2', important: 'on' }), 'session=1', 'http://edge/', f);
		expect(r).toMatchObject({ ok: true, value: { commands: [{ id: 'c1', seq: 4 }], failed: {} } });
		const [url, init] = vi.mocked(f).mock.calls[0];
		expect(url).toBe('http://edge/v1/shops/shop%201/control-commands');
		expect(init?.headers).toMatchObject({ Cookie: 'session=1', 'Idempotency-Key': 'form-key-0001' });
		expect(JSON.parse(String(init?.body))).toEqual({
			kind: 'pricing.set_base_price',
			payload: { sku: 'A', location: 's', unit_price_minor: 5 },
			important: true,
			expires_in_seconds: 7200
		});
	});

	it('aims an order at one till', async () => {
		const f = reply(201, { id: 'c1', seq: 1 });
		await issueControl('s', 't1', must({ scope: 'till', target: TILL }), 'c', 'http://edge', f);
		expect(JSON.parse(String(vi.mocked(f).mock.calls[0][1]?.body))).toMatchObject({ target: TILL });
	});

	it('sends a business-wide order to the tenant route and reports shops that failed', async () => {
		const f = reply(207, { commands: [{ id: 'a', seq: 1 }, { id: 'b', seq: 9 }], failed: { shopC: 'unavailable' } });
		const r = await issueControl('s', 'tenant 1', must({ scope: 'business' }), 'c', 'http://edge', f);
		expect(vi.mocked(f).mock.calls[0][0]).toBe('http://edge/v1/tenants/tenant%201/control-commands');
		expect(r).toMatchObject({ ok: true, value: { failed: { shopC: 'unavailable' } } });
		expect(r.ok && r.value.commands).toHaveLength(2);
	});

	it('explains an MFA refusal and a lost session', async () => {
		const forbidden = await issueControl('s', 't', must(), 'c', 'http://edge', reply(403, { message: 'forbidden' }));
		expect(!forbidden.ok && forbidden.message).toContain('authenticator');
		const gone = await issueControl('s', 't', must(), 'c', 'http://edge', reply(401, {}));
		expect(!gone.ok && gone.message).toContain('Sign in');
	});

	it('rejects a reply without an id, and reports Platform down', async () => {
		expect(await issueControl('s', 't', must(), 'c', 'http://edge', reply(201, {}))).toMatchObject({ ok: false, status: 502 });
		const down = vi.fn(async () => {
			throw new TypeError('refused');
		}) as unknown as typeof fetch;
		expect(await issueControl('s', 't', must(), 'c', 'http://edge', down)).toMatchObject({ ok: false, status: 503 });
	});
});

describe('loadControl', () => {
	it('loads the three lists together and survives one failing', async () => {
		const f = vi.fn(async (url: string) => {
			if (url.includes('control-commands')) return new Response(JSON.stringify({ commands: [{ id: 'c1' }] }), { status: 200 });
			if (url.includes('/tills')) return new Response(JSON.stringify({ tills: [{ installation_id: 't1' }] }), { status: 200 });
			return new Response('{}', { status: 500 });
		}) as unknown as typeof fetch;
		const r = await loadControl('s1', 'c', 'http://edge', f);
		expect(r.commands).toHaveLength(1);
		expect(r.tills).toHaveLength(1);
		expect(r.journal).toEqual([]);
		expect(r.failure).toContain('500');
	});
});

describe('wording', () => {
	it('says what happened to an order across tills', () => {
		const at = '';
		expect(describeOutcome({})).toBe('Waiting for the tills');
		expect(describeOutcome({ outcomes: [{ installation_id: 'a', state: 'applied', at }] })).toBe('Done on the till');
		expect(describeOutcome({ outcomes: [{ installation_id: 'a', state: 'applied', at }, { installation_id: 'b', state: 'applied', at }] })).toBe('Done on 2 tills');
		expect(describeOutcome({ outcomes: [{ installation_id: 'a', state: 'rejected', message: 'bad price', at }] })).toBe('Till refused it: bad price');
		expect(describeOutcome({ outcomes: [{ installation_id: 'a', state: 'applied', at }, { installation_id: 'b', state: 'expired', at }] })).toBe('1 of 2 answers are done');
	});

	it('names the follower when a controller answered for it', () => {
		const o = { installation_id: 'main', delegate: 'd1', delegate_name: 'Counter 2', state: 'applied' as const, at: '' };
		expect(describeAnswer(o)).toBe('Counter 2 (via main): Done');
		expect(describeAnswer({ installation_id: 'main', state: 'rejected', message: 'no', at: '' })).toBe('main: Refused, no');
	});

	it('grades freshness by age and treats a bad date as stale', () => {
		const now = Date.parse('2026-12-16T12:00:00Z');
		expect(freshness({ reported_at: '2026-12-16T11:59:00Z' }, now)).toBe('live');
		expect(freshness({ reported_at: '2026-12-16T11:40:00Z' }, now)).toBe('recent');
		expect(freshness({ reported_at: '2026-12-15T12:00:00Z' }, now)).toBe('stale');
		expect(freshness({ reported_at: 'nonsense' }, now)).toBe('stale');
	});
});
