/**
 * Tenant-level WhatsApp settings and device pairing, as Platform exposes them
 * on `/v1/tenants/{id}/whatsapp`. The owner must have MFA; a password-only
 * session gets 403 and the UI explains how to finish securing the account.
 */
import type { IamFailure, IamFailureCode, IamResult } from './client';

export interface WhatsAppStatus {
	configured: boolean;
	enabled: boolean;
	linkedDevice: boolean;
	needsRelink: boolean;
	pairingAvailable: boolean;
}

export interface PairingStatus {
	state: string;
	qrPng: string | null;
}

export interface WhatsAppClient {
	status(tenantId: string): Promise<IamResult<WhatsAppStatus | null>>;
	update(
		tenantId: string,
		input: { enabled: boolean; transactionalConsent: boolean; optOutPolicy: boolean }
	): Promise<IamResult<WhatsAppStatus>>;
	pairingStatus(tenantId: string): Promise<IamResult<PairingStatus>>;
	startPairing(tenantId: string, input: { transactionalConsent: boolean; optOutPolicy: boolean }): Promise<IamResult<PairingStatus>>;
	unlink(tenantId: string): Promise<IamResult<null>>;
}

export interface WhatsAppClientOptions {
	baseUrl?: string;
	cookie?: string;
	fetchFn?: typeof fetch;
}

const MESSAGES: Record<IamFailureCode, string> = {
	no_account: 'We could not find this business.',
	invalid_credentials: 'Your session ended. Sign in again.',
	authenticator_required: 'Enter the 6-digit code from your authenticator app.',
	rate_limited: 'Too many attempts. Wait a minute and try again.',
	invalid_request: 'That change was not accepted. Check the details and try again.',
	unavailable: 'WhatsApp settings are temporarily unavailable. Try again in a moment.'
};
const fail = (code: IamFailureCode): { ok: false; failure: IamFailure } => ({
	ok: false,
	failure: { code, message: MESSAGES[code] }
});

async function readJson(res: Response): Promise<Record<string, unknown>> {
	try {
		const body: unknown = await res.json();
		return typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown): boolean => v === true;

function statusOf(body: Record<string, unknown>): WhatsAppStatus {
	return {
		configured: bool(body.configured),
		enabled: bool(body.enabled),
		linkedDevice: bool(body.linked_device),
		needsRelink: bool(body.needs_relink),
		pairingAvailable: bool(body.pairing_available)
	};
}

function failureFor(status: number, body: Record<string, unknown>): { ok: false; failure: IamFailure } {
	const raw = str(body.error);
	if (status === 401) return fail('invalid_credentials');
	if (status === 403) return fail('invalid_request');
	if (status === 409) {
		const busy = raw === 'pairing_busy';
		return {
			ok: false,
			failure: {
				code: 'invalid_request',
				message: busy
					? 'WhatsApp pairing is already in progress for this business.'
					: 'Approve a WhatsApp sender before turning order updates on.'
			}
		};
	}
	if (status === 429) return fail('rate_limited');
	if (status === 400) return fail('invalid_request');
	return fail('unavailable');
}

export function createWhatsAppClient(options: WhatsAppClientOptions = {}): WhatsAppClient {
	const base = (options.baseUrl ?? '').replace(/\/+$/, '');
	const doFetch = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

	async function call(path: string, init: RequestInit = {}): Promise<Response | null> {
		const headers: Record<string, string> = { Accept: 'application/json' };
		if (init.body) headers['Content-Type'] = 'application/json';
		if (options.cookie) headers.Cookie = options.cookie;
		try {
			return await doFetch(`${base}${path}`, { ...init, headers, credentials: 'same-origin' });
		} catch {
			return null;
		}
	}

	const tenantPath = (id: string) => `/v1/tenants/${encodeURIComponent(id)}/whatsapp`;

	return {
		async status(tenantId) {
			const res = await call(tenantPath(tenantId));
			if (!res) return fail('unavailable');
			const body = await readJson(res);
			// 404/403: the business has no sender yet, or this session cannot manage it.
			if (res.status === 404) return { ok: true, value: null };
			if (!res.ok) return failureFor(res.status, body);
			return { ok: true, value: statusOf(body) };
		},

		async update(tenantId, input) {
			const res = await call(tenantPath(tenantId), {
				method: 'PUT',
				body: JSON.stringify({
					enabled: input.enabled,
					transactional_consent: input.transactionalConsent,
					opt_out_policy: input.optOutPolicy
				})
			});
			if (!res) return fail('unavailable');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			return { ok: true, value: statusOf(body) };
		},

		async pairingStatus(tenantId) {
			const res = await call(`${tenantPath(tenantId)}/pairing`);
			if (!res) return fail('unavailable');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			return { ok: true, value: { state: str(body.state), qrPng: str(body.qr_png) || null } };
		},

		async startPairing(tenantId, input) {
			const res = await call(`${tenantPath(tenantId)}/pairing`, {
				method: 'POST',
				body: JSON.stringify({
					transactional_consent: input.transactionalConsent,
					opt_out_policy: input.optOutPolicy
				})
			});
			if (!res) return fail('unavailable');
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			return { ok: true, value: { state: str(body.state, 'pairing'), qrPng: str(body.qr_png) || null } };
		},

	async unlink(tenantId) {
		const res = await call(`${tenantPath(tenantId)}/pairing`, { method: 'DELETE' });
		if (!res) return fail('unavailable');
		if (res.status === 409) return { ok: true, value: null };
		if (!res.ok) return failureFor(res.status, await readJson(res));
		return { ok: true, value: null };
	}
	};
}
