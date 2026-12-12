import { beforeEach, describe, expect, it } from 'vitest';
import { createMockEdge, OWNERS, PASSWORD, TOTP_CODE } from './handler';
import { mockSenderId } from './owner-messaging';

const [a, b] = OWNERS;
const mainShop = (tenantId: string) => `${tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
let edge = createMockEdge();
beforeEach(() => {
	edge = createMockEdge();
});

const signIn = (owner: (typeof OWNERS)[number]) =>
	edge
		.handle({
			method: 'POST',
			path: '/v1/sign-in',
			contentType: 'application/json',
			body: JSON.stringify({ tenant_id: owner.tenantId, phone: owner.phone, password: PASSWORD, totp_code: TOTP_CODE })
		})
		.headers!['Set-Cookie'].split(';')[0];

const queue = (cookie: string | undefined, over: Record<string, string> = {}, key = 'key-1') =>
	edge.handle({
		method: 'POST',
		path: '/v1/owner/messages',
		contentType: 'application/json',
		cookie,
		idempotencyKey: key,
		body: JSON.stringify({
			sender_id: mockSenderId(a.tenantId),
			shop_id: mainShop(a.tenantId),
			to: '+923001112233',
			body_text: 'hi',
			category: 'transactional',
			purpose: 'owner_message',
			...over
		})
	});

const get = (path: string, cookie?: string) => edge.handle({ method: 'GET', path, cookie });
const idOf = (res: { json?: unknown }) => (res.json as { id: string }).id;

describe('owner messaging', () => {
	it('is 401 without a session', () => {
		expect(get('/v1/owner/senders').status).toBe(401);
		expect(queue(undefined).status).toBe(401);
	});

	it('queues for the owner and replays the same job for the same key', () => {
		const cookie = signIn(a);
		const first = queue(cookie);
		expect(first).toMatchObject({ status: 201, json: { status: 'queued' } });
		expect(idOf(queue(cookie))).toBe(idOf(first));
	});

	it("404s another tenant's shop or sender", () => {
		const cookie = signIn(a);
		expect(queue(cookie, { shop_id: mainShop(b.tenantId) }).status).toBe(404);
		expect(queue(cookie, { sender_id: mockSenderId(b.tenantId) }).status).toBe(404);
		expect(get(`/v1/owner/senders/${mockSenderId(b.tenantId)}`, cookie).status).toBe(404);
	});

	it('hides a job from another tenant', () => {
		const id = idOf(queue(signIn(a)));
		expect(get(`/v1/owner/messages/${id}`, signIn(a)).status).toBe(200);
		expect(get(`/v1/owner/messages/${id}`, signIn(b)).status).toBe(404);
	});
});
