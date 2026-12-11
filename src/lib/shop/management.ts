/**
 * Shop management the owner can perform from Portal: staff roles and PINs, and
 * stock adjustments.
 *
 * These call a portal-shaped Platform route (`/pos/v1/portal/shops/{id}/...`).
 * The local mock implements it today. A server that has not shipped the route
 * answers 404/405/501 and the portal reports `available: false` instead of
 * pretending the action worked, so the UI can hide management until the
 * backend publishes it. Reads never guess: every field is parsed defensively.
 */
import type { IamFailureCode } from '../iam/client';

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'staff' | string;

export interface StaffMember {
	id: string;
	name: string;
	phone: string;
	role: StaffRole;
	shopIds: string[];
	active: boolean;
	pinSet: boolean;
	addedAt: string | null;
}

export type ManagementResult<T> =
	| { ok: true; value: T }
	| { ok: false; status: number; message: string; available: false };

export interface ManagementOptions {
	baseUrl?: string;
	cookie?: string;
	fetchFn?: typeof fetch;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown): boolean => v === true;

const MESSAGES: Record<IamFailureCode, string> = {
	no_account: 'We could not find this business.',
	invalid_credentials: 'Your session ended. Sign in again.',
	authenticator_required: 'Enter the 6-digit code from your authenticator app.',
	rate_limited: 'Too many attempts. Wait a minute and try again.',
	invalid_request: 'That change was not accepted. Check the details and try again.',
	unavailable: 'Management is temporarily unavailable. Try again in a moment.'
};
const unavailable = (status: number, message: string): { ok: false; status: number; message: string; available: false } => ({
	ok: false,
	status,
	message,
	available: false
});

function failureFor(status: number, body: Record<string, unknown>): { ok: false; status: number; message: string; available: false } {
	// 404/405/501 mean the deployment does not carry this route yet.
	if (status === 404 || status === 405 || status === 501) {
		return unavailable(status, 'This management feature is not available on this server yet.');
	}
	const detail = str(body.message) || str((isRecord(body.error) ? body.error.message : '') as string);
	if (status === 401) return unavailable(401, 'Your session ended. Sign in again.');
	if (status === 403) return unavailable(403, 'Sign in with your authenticator code to manage this shop.');
	if (status === 409) return unavailable(409, detail || 'That change conflicts with an existing one. Reload and try again.');
	if (status === 429) return unavailable(429, 'Too many attempts. Wait a minute and try again.');
	return unavailable(status, detail || `The service answered ${status}. Try again in a moment.`);
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	try {
		const body: unknown = await res.json();
		return isRecord(body) ? body : {};
	} catch {
		return {};
	}
}

function staffOf(raw: unknown): StaffMember | null {
	if (!isRecord(raw)) return null;
	const id = str(raw.id);
	const name = str(raw.name);
	if (!id || !name) return null;
	return {
		id,
		name,
		phone: str(raw.phone),
		role: str(raw.role, 'staff'),
		shopIds: Array.isArray(raw.shop_ids) ? raw.shop_ids.filter((v): v is string => typeof v === 'string') : [],
		active: bool(raw.active),
		pinSet: bool(raw.pin_set),
		addedAt: str(raw.added_at) || null
	};
}

export function createManagementClient(options: ManagementOptions = {}) {
	const base = (options.baseUrl ?? '').replace(/\/+$/, '');
	const doFetch = options.fetchFn ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));

	async function call(path: string, init: RequestInit = {}): Promise<Response | null> {
		const headers: Record<string, string> = { Accept: 'application/json' };
		if (init.body) headers['Content-Type'] = 'application/json';
		if (options.cookie) headers.Cookie = options.cookie;
		try {
			return await doFetch(`${base}${path}`, {
				...init,
				headers,
				credentials: 'same-origin',
				signal: AbortSignal.timeout(10_000)
			});
		} catch {
			return null;
		}
	}

	const shopPath = (shopId: string) => `/pos/v1/portal/shops/${encodeURIComponent(shopId)}`;

	return {
		async listStaff(shopId: string): Promise<ManagementResult<StaffMember[]>> {
			const res = await call(`${shopPath(shopId)}/staff`);
			if (!res) return unavailable(503, MESSAGES.unavailable);
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const rows = Array.isArray(body.staff) ? body.staff : [];
			return { ok: true, value: rows.flatMap((row) => { const next = staffOf(row); return next ? [next] : []; }) };
		},

		async resetPin(shopId: string, staffId: string): Promise<ManagementResult<StaffMember>> {
			const res = await call(`${shopPath(shopId)}/staff/${encodeURIComponent(staffId)}/pin-reset`, {
				method: 'POST',
				body: '{}'
			});
			if (!res) return unavailable(503, MESSAGES.unavailable);
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const member = staffOf(body.staff);
			return member
				? { ok: true, value: member }
				: unavailable(502, 'The service sent an unexpected reply.');
		},

		async setStaffActive(shopId: string, staffId: string, active: boolean): Promise<ManagementResult<StaffMember>> {
			const res = await call(`${shopPath(shopId)}/staff/${encodeURIComponent(staffId)}`, {
				method: 'PATCH',
				body: JSON.stringify({ active })
			});
			if (!res) return unavailable(503, MESSAGES.unavailable);
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const member = staffOf(body.staff);
			return member
				? { ok: true, value: member }
				: unavailable(502, 'The service sent an unexpected reply.');
		},

		/** `delta` adds (or removes) units; `set` makes available stock an exact number. */
		async adjustStock(
			shopId: string,
			sku: string,
			change: { delta: number } | { set: number }
		): Promise<ManagementResult<{ sku: string; available: string; onHand: string }>> {
			const res = await call(`${shopPath(shopId)}/inventory/${encodeURIComponent(sku)}/adjust`, {
				method: 'POST',
				body: JSON.stringify(change)
			});
			if (!res) return unavailable(503, MESSAGES.unavailable);
			const body = await readJson(res);
			if (!res.ok) return failureFor(res.status, body);
			const item = isRecord(body.item) ? body.item : {};
			const resultSku = str(item.sku, sku);
			return {
				ok: true,
				value: {
					sku: resultSku,
					available: str(item.available, '0'),
					onHand: str(item.on_hand, '0')
				}
			};
		}
	};
}

export function explainManagement(failure: ManagementResult<unknown>): string {
	return failure.ok ? '' : failure.message;
}
