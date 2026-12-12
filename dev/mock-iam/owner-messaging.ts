/**
 * Stand-in for Messaging's /v1/owner/* routes, mirroring the check order and wire
 * shapes of messaging/application/api (owner.go, handlers.go, dto.go).
 * Every mock session is an owner, so permissions are not modelled here.
 */
import { randomUUID } from 'node:crypto';
import type { MockRequest, MockResponse } from './handler';

const PREFIX = '/v1/owner/';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const E164 = /^\+[1-9]\d{7,14}$/;

export const mockSenderId = (tenantId: string) =>
	`${tenantId.slice(0, 2)}000000-0000-4000-8000-0000000000aa`;

const senderOf = (tenantId: string) => ({
	id: mockSenderId(tenantId),
	scope: 'business',
	scope_id: tenantId,
	phone: '+923000000001',
	provider: 'manual',
	status: 'connected'
});

interface Job {
	id: string;
	sender_id: string;
	status: string;
	category: string;
	purpose: string;
	recipient: string;
	attempts: number;
}

const fail = (status: number, error: string): MockResponse => ({ status, json: { error } });
const text = (value: unknown) => (typeof value === 'string' ? value : '');

function jsonObject(raw: string | undefined): Record<string, unknown> | null {
	try {
		const parsed: unknown = JSON.parse(raw ?? '');
		return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

export function createOwnerMessaging(tenantOfShop: (shopId: string) => string | null) {
	const jobs = new Map<string, { tenantId: string; job: Job }>();
	const replays = new Map<string, Job>(); // "tenant:key" -> job

	function queue(req: MockRequest, tenantId: string): MockResponse {
		const input = jsonObject(req.body);
		if (!input) return fail(400, 'invalid json');
		const shopId = text(input.shop_id);
		const senderId = text(input.sender_id);
		if (!UUID.test(shopId)) return fail(400, 'shop_id: invalid');
		if (!UUID.test(senderId)) return fail(400, 'sender_id: invalid');
		const key = req.idempotencyKey || text(input.idempotency_key);
		if (!key) return fail(400, 'Idempotency-Key header required');
		if (tenantOfShop(shopId) !== tenantId) return fail(404, 'shop not found');
		if (senderId !== mockSenderId(tenantId)) return fail(404, 'sender not found');
		const recipient = text(input.to);
		if (!E164.test(recipient)) return fail(400, 'to: invalid phone number');
		const purpose = text(input.purpose);
		if (!purpose) return fail(400, 'queue: purpose required');

		const replayKey = `${tenantId}:${key}`;
		let job = replays.get(replayKey);
		if (!job) {
			job = {
				id: randomUUID(),
				sender_id: senderId,
				status: 'queued',
				category: text(input.category),
				purpose,
				recipient,
				attempts: 0
			};
			replays.set(replayKey, job);
			jobs.set(job.id, { tenantId, job });
		}
		return { status: 201, json: job };
	}

	/** Returns null for paths this surface does not serve. */
	function handle(req: MockRequest, tenantId: string | undefined): MockResponse | null {
		if (!req.path.startsWith(PREFIX)) return null;
		if (!tenantId) return fail(401, 'signed-in owner required');
		const [resource, id, ...rest] = req.path.slice(PREFIX.length).split('/');
		if (rest.length) return fail(404, 'not found');
		const method = req.method.toUpperCase();

		if (resource === 'senders' && method === 'GET') {
			if (!id) return { status: 200, json: [senderOf(tenantId)] };
			return id === mockSenderId(tenantId)
				? { status: 200, json: senderOf(tenantId) }
				: fail(404, 'sender not found');
		}
		if (resource === 'messages' && method === 'POST' && !id) return queue(req, tenantId);
		if (resource === 'messages' && method === 'GET' && id) {
			const found = jobs.get(id);
			return found?.tenantId === tenantId ? { status: 200, json: found.job } : fail(404, 'job not found');
		}
		return fail(404, 'not found');
	}

	function reset() {
		jobs.clear();
		replays.clear();
	}

	return { handle, reset };
}
