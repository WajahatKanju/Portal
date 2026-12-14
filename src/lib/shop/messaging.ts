/**
 * Messaging client for the Portal owner surface.
 *
 * Calls Messaging's /v1/owner/* routes through the edge (the same origin that fronts IAM and
 * Platform). The browser's IAM cookie is forwarded to the edge, which verifies the session and
 * tells Messaging who the owner is. The portal never sends a tenant: Messaging takes it from the
 * verified session and checks that the shop and sender belong to it.
 */

export interface Sender {
	id: string;
	scope: string;
	scopeId: string | null;
	phone: string;
	provider: string;
	status: string;
	name?: string;
}

export type SendersResult =
	| { ok: true; value: Sender[] }
	| { ok: false; status: number; message: string };

export type QueueResult =
	| { ok: true; id: string; status: string; bodyText?: string; to?: string; senderId?: string; shopId?: string; queuedAt?: string }
	| { ok: false; status: number; message: string };

export type MessageStatus =
	| { ok: true; status: string; category: string; purpose: string; recipient: string; attempts: number; lastError: string | null; bodyText?: string; sender?: string; queuedAt?: string; device?: string; user?: string }
	| { ok: false; status: number; message: string };

const readJson = async (res: Response): Promise<Record<string, unknown>> => {
	try {
		const body: unknown = await res.json();
		return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
	} catch {
		return {};
	}
};

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

const sendersOf = (raw: unknown): Sender[] | null => {
	if (!Array.isArray(raw)) return null;
	return raw.flatMap<Sender>((row) => {
		if (typeof row !== 'object' || row === null) return [];
		const r = row as Record<string, unknown>;
		const id = str(r.id);
		if (!id) return [];
		return [{
			id,
			scope: str(r.scope),
			scopeId: typeof r.scope_id === 'string' ? r.scope_id : null,
			phone: str(r.phone),
			provider: str(r.provider),
			status: str(r.status),
			name: str(r.name) || str(r.display_name) || str(r.phone)
		}];
	});
};

const baseOf = (edge: string): string => edge.replace(/\/+$/, '');

const errorMessage = (body: Record<string, unknown>, status: number): string => {
	const error = body.error;
	if (typeof error === 'string' && error) return error;
	if (error && typeof error === 'object' && 'message' in error && typeof (error as Record<string, unknown>).message === 'string') {
		return (error as Record<string, unknown>).message as string;
	}
	return `Messaging answered ${status}.`;
};

export async function listSenders(
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<SendersResult> {
	const base = baseOf(edge);
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/owner/senders`, {
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(10_000)
		});
	} catch {
		return { ok: false, status: 503, message: 'Could not reach Messaging. Try again in a moment.' };
	}
	const body = await readJson(res);
	if (!res.ok) {
		return { ok: false, status: res.status, message: errorMessage(body, res.status) };
	}
	const senders = sendersOf(body);
	if (!senders) return { ok: false, status: 502, message: 'Messaging sent an unexpected reply.' };
	return { ok: true, value: senders };
}

export async function queueMessage(
	senderId: string,
	to: string,
	bodyText: string,
	purpose: string,
	category: string,
	idempotencyKey: string,
	cookie: string,
	edge: string,
	shopId: string,
	fetchFn: typeof fetch = fetch
): Promise<QueueResult> {
	const base = baseOf(edge);
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/owner/messages`, {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'Idempotency-Key': idempotencyKey,
				Cookie: cookie
			},
			body: JSON.stringify({ sender_id: senderId, to, body_text: bodyText, purpose, category, shop_id: shopId }),
			signal: AbortSignal.timeout(10_000)
		});
	} catch {
		return { ok: false, status: 503, message: 'Could not reach Messaging. Try again in a moment.' };
	}
	const body = await readJson(res);
	if (!res.ok) {
		return { ok: false, status: res.status, message: errorMessage(body, res.status) };
	}
	return {
		ok: true,
		id: str(body.id),
		status: str(body.status, 'queued'),
		bodyText: str(body.body_text) || str(body.body),
		to: str(body.to),
		senderId: str(body.sender_id),
		shopId: str(body.shop_id),
		queuedAt: str(body.queued_at) || str(body.created_at)
	};
}

export async function showMessage(
	id: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<MessageStatus> {
	const base = baseOf(edge);
	let res: Response;
	try {
		res = await fetchFn(`${base}/v1/owner/messages/${encodeURIComponent(id)}`, {
			headers: { Accept: 'application/json', Cookie: cookie },
			signal: AbortSignal.timeout(10_000)
		});
	} catch {
		return { ok: false, status: 503, message: 'Could not reach Messaging. Try again in a moment.' };
	}
	if (res.status === 404) return { ok: false, status: 404, message: 'Message not found.' };
	if (!res.ok) {
		return { ok: false, status: res.status, message: `Messaging answered ${res.status}.` };
	}
	const body = await readJson(res);
	return {
		ok: true,
		status: str(body.status),
		category: str(body.category),
		purpose: str(body.purpose),
		recipient: str(body.recipient),
		attempts: typeof body.attempts === 'number' ? body.attempts : 0,
		lastError: typeof body.last_error === 'string' ? body.last_error : null,
		bodyText: str(body.body_text) || str(body.body) || str(body.content) || str(body.message),
		sender: str(body.sender) || str(body.sender_phone) || str(body.from) || str(body.sender_name),
		queuedAt: str(body.queued_at) || str(body.created_at) || str(body.queued),
		device: str(body.device) || str(body.device_id) || str(body.device_name),
		user: str(body.user) || str(body.user_id) || str(body.sent_by) || str(body.user_name)
	};
}
