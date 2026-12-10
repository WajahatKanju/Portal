/**
 * Creates a shop through Platform, on behalf of the signed-in owner (cookie forwarded through the edge).
 *
 * Built so that a retry is always safe:
 *  - every attempt carries an Idempotency-Key, so a retry after a timeout cannot create a second shop
 *    (if Platform ignores the header, its 409 "address taken" answer still stops a duplicate);
 *  - the request has a hard timeout, so a hung Platform cannot hold the page forever;
 *  - the draft is validated again here: the browser is never trusted;
 *  - the reply is read defensively: { shop_id } or { id }, flat or inside { data }.
 */
import { validateDraft, type ShopDraft } from './domain';

/** Platform's shop endpoint accepts only the name (unknown fields are rejected). */
const platformShopBody = (draft: ShopDraft) => ({ name: draft.name.trim() });

export interface CreatedShop {
	shopId: string;
	name: string;
	status: string;
	storefrontUrl: string | null;
}

export type CreateShopResult =
	| { ok: true; shop: CreatedShop }
	| { ok: false; status: number; message: string };

export const CREATE_SHOP_TIMEOUT_MS = 10_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const newIdempotencyKey = (): string => crypto.randomUUID();
export const isIdempotencyKey = (value: unknown): value is string =>
	typeof value === 'string' && UUID.test(value);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Platform's own wording when it sends one: { message } or sync-style { error: { message } }. */
function detailOf(body: Record<string, unknown>): string {
	if (typeof body.message === 'string') return body.message;
	if (isRecord(body.error) && typeof body.error.message === 'string') return body.error.message;
	return '';
}

function explainStatus(status: number, detail: string): { status: number; message: string } {
	switch (status) {
		case 400:
		case 422:
			return { status: 400, message: detail || 'Platform rejected those details.' };
		case 401:
			return { status: 401, message: 'Your session ended. Sign in again.' };
		case 403:
			return {
				status: 403,
				message: `${detail || 'Platform did not allow this.'} Sign in with your authenticator code and try again.`
			};
		case 409:
			return { status: 409, message: 'That address is already taken. Try a different name or domain.' };
		case 429:
			return { status: 429, message: 'Too many attempts. Wait a minute and try again.' };
		case 404:
		case 405:
			return { status: 502, message: 'Creating shops is not available on this server yet.' };
		default:
			return { status: 502, message: `Platform had a problem (${status}). Try again in a moment.` };
	}
}

export async function createShopViaPlatform(
	draft: ShopDraft,
	tenantId: string,
	idempotencyKey: string,
	cookie: string,
	edge: string,
	fetchFn: typeof fetch = fetch
): Promise<CreateShopResult> {
	const errors = validateDraft(draft);
	const invalid = errors.name ?? errors.customDomain;
	if (invalid) return { ok: false, status: 400, message: invalid };
	if (!tenantId.trim()) return { ok: false, status: 401, message: 'Your session ended. Sign in again.' };
	if (!isIdempotencyKey(idempotencyKey)) {
		return { ok: false, status: 400, message: 'This page expired. Reload it and try again.' };
	}

	const base = edge.replace(/\/+$/, '');
	let res: Response;
	try {
		// Platform owns a tenant's shops. The tenant is taken from the verified session;
		// the body carries only the shop name.
		res = await fetchFn(`${base}/v1/tenants/${encodeURIComponent(tenantId)}/shops`, {
			method: 'POST',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				'Idempotency-Key': idempotencyKey,
				Cookie: cookie
			},
			body: JSON.stringify(platformShopBody(draft)),
			signal: AbortSignal.timeout(CREATE_SHOP_TIMEOUT_MS)
		});
	} catch (failure) {
		if (failure instanceof DOMException && failure.name === 'TimeoutError') {
			return {
				ok: false,
				status: 504,
				message:
					'Platform took too long to answer. Your shop may have been created: check My shops, or try again (a retry will not create a duplicate).'
			};
		}
		return { ok: false, status: 503, message: 'Could not reach Platform. Try again in a moment.' };
	}

	const parsed: unknown = await res.json().catch(() => null);
	const body = isRecord(parsed) ? parsed : {};

	if (!res.ok) return { ok: false, ...explainStatus(res.status, detailOf(body)) };

	const payload = isRecord(body.data) ? body.data : body;
	const shopId = str(payload.shop_id) || str(payload.id);
	if (!shopId) return { ok: false, status: 502, message: 'Platform sent an unexpected reply.' };

	return {
		ok: true,
		shop: {
			shopId,
			name: str(payload.name) || draft.name.trim(),
			status: str(payload.status),
			storefrontUrl: str(payload.storefront_url) || null
		}
	};
}
