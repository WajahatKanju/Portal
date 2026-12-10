/**
 * In-memory stand-in for the edge in front of IAM + Platform, for developing
 * the portal without the whole stack.
 *
 * Mirrors what the real services answer for:
 *   GET  /pos/v1/tenant-by-phone?phone=   (Platform, public)
 *   POST /v1/sign-in                      (IAM)
 *   GET  /v1/sessions/current             (IAM)
 *   POST /v1/sessions/logout              (IAM)
 *   GET  /v1/tenants/{id}                 (Platform, needs a session)
 * Error bodies use the real shapes: IAM { error }, Platform { error, message }.
 * handler.test.ts is the contract check; update both when IAM or Platform change.
 *
 * Lives outside src/ so it can never end up in the portal bundle.
 */
import { randomInt, randomUUID } from 'node:crypto'; // step3
import { normalizeHost, previewSlug, validateDraft } from '../../src/lib/shop/domain'; // step1

export const COOKIE_NAME = 'mock-iam-session';
export const PASSWORD = 'correct-horse';
export const TOTP_CODE = '123456';

// step3: claim codes are one-time and short-lived, like Platform's.
export const CLAIM_TTL_MS = 5 * 60_000;
const CLAIM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I: easy to read out loud

interface Owner {
	phone: string;
	tenantId: string;
	totp: boolean;
	storeName: string;
}

export const OWNERS: readonly Owner[] = [
	{ phone: '+923001234567', tenantId: 'a1111111-1111-4111-8111-111111111111', totp: false, storeName: 'Mock General Store' },
	{ phone: '+923451234567', tenantId: 'b2222222-2222-4222-8222-222222222222', totp: true, storeName: 'Mock Boutique' }
];

export interface MockRequest {
	method: string;
	path: string;
	query?: string;
	contentType?: string;
	cookie?: string;
	body?: string;
	/** Idempotency-Key header, when the caller sent one. */ // step1
	idempotencyKey?: string;
}
export interface MockResponse {
	status: number;
	json?: unknown;
	headers?: Record<string, string>;
}

const iamError = (status: number, error: string): MockResponse => ({ status, json: { error } });
const platformError = (status: number, error: string, message: string): MockResponse => ({
	status,
	json: { error, message }
});

const E164 = /^\+[1-9]\d{7,14}$/;
const MAX_FAILURES = 5;

function sessionIdFrom(cookie: string | undefined): string | null {
	for (const part of (cookie ?? '').split(';')) {
		const [name, ...rest] = part.trim().split('=');
		if (name === COOKIE_NAME) return rest.join('=') || null;
	}
	return null;
}

export function createMockEdge(options: { now?: () => number } = {}) {
	const now = options.now ?? Date.now; // step3: tests move this clock to expire claim codes
	const sessions = new Map<string, { tenantId: string; assurance: string }>();
	const failures = new Map<string, number>();
	// step1: shops added through POST /v1/shops (per tenant), the addresses they took, and the
	// answers already given for an Idempotency-Key, so a retry returns the same shop.
	const shopsByTenant = new Map<string, Array<{ id: string; name: string; status: string; main: boolean }>>();
	const takenAddresses = new Set<string>();
	const replays = new Map<string, MockResponse>();
	// step3: one-time POS claim codes, keyed by code
	const claims = new Map<string, { shopId: string; tenantId: string; expiresAt: number; used: boolean }>();
	// step4: sales the POS "sent" per shop, newest first, as Sync's monitor snapshot would list them
	const sales = new Map<string, Array<{ order_id: string; currency: string; total_minor: string; occurred_at: string }>>();

	function reset() {
		sessions.clear();
		failures.clear();
		shopsByTenant.clear();
		takenAddresses.clear();
		replays.clear();
		claims.clear();
		sales.clear(); // step4
	}

	function signIn(req: MockRequest): MockResponse {
		if (!(req.contentType ?? '').toLowerCase().startsWith('application/json')) {
			return iamError(415, 'json_required');
		}
		let input: Record<string, unknown>;
		try {
			const parsed: unknown = JSON.parse(req.body ?? '');
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			input = parsed as Record<string, unknown>;
		} catch {
			return iamError(400, 'invalid_request');
		}
		const tenantId = typeof input.tenant_id === 'string' ? input.tenant_id : '';
		const phone = typeof input.phone === 'string' ? input.phone : '';
		const password = typeof input.password === 'string' ? input.password : '';
		const totp = typeof input.totp_code === 'string' ? input.totp_code : '';
		if (!tenantId || !phone || !password) return iamError(400, 'invalid_request');

		if ((failures.get(phone) ?? 0) >= MAX_FAILURES) return iamError(429, 'try_again');
		const bad = () => {
			failures.set(phone, (failures.get(phone) ?? 0) + 1);
			return iamError(401, 'invalid_credentials');
		};

		const owner = OWNERS.find((o) => o.phone === phone && o.tenantId === tenantId);
		if (!owner || password !== PASSWORD) return bad();
		if (owner.totp) {
			if (!totp) return iamError(401, 'authenticator_required');
			if (totp !== TOTP_CODE) return bad();
		}

		failures.delete(phone);
		const id = randomUUID();
		const assurance = owner.totp ? 'mfa' : 'password';
		sessions.set(id, { tenantId: owner.tenantId, assurance });
		return {
			status: 200,
			json: {
				access_token: `mock-${id}`,
				expires_at: new Date(Date.now() + 8 * 3600_000).toISOString(),
				step_up_required: false,
				assurance
			},
			headers: { 'Set-Cookie': `${COOKIE_NAME}=${id}; Path=/; HttpOnly; SameSite=Strict` }
		};
	}

	/** POST /v1/shops. The tenant comes from the session, never from the body. */
	function createShop(req: MockRequest, tenantId: string): MockResponse {
		if (!(req.contentType ?? '').toLowerCase().startsWith('application/json')) {
			return platformError(415, 'invalid_request', 'Content-Type must be application/json');
		}
		const replayKey = req.idempotencyKey ? `${tenantId}:${req.idempotencyKey}` : '';
		const replay = replayKey ? replays.get(replayKey) : undefined;
		if (replay) return replay;

		let input: Record<string, unknown>;
		try {
			const parsed: unknown = JSON.parse(req.body ?? '');
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			input = parsed as Record<string, unknown>;
		} catch {
			return platformError(400, 'invalid_request', 'invalid JSON');
		}
		const name = typeof input.name === 'string' ? input.name : '';
		const domain = typeof input.domain === 'string' ? input.domain : '';
		const domainType = input.domain_type;
		if (domainType !== 'subdomain' && domainType !== 'custom') {
			return platformError(400, 'invalid_request', 'domain_type must be subdomain or custom');
		}
		const errors = validateDraft({ name, domainType, customDomain: domain });
		const invalid = errors.name ?? errors.customDomain;
		if (invalid) return platformError(400, 'invariant_violated', invalid);

		const address = domainType === 'custom' ? normalizeHost(domain) : `${previewSlug(name)}.portal.test`;
		if (takenAddresses.has(address)) return platformError(409, 'already_exists', 'that address is already taken');
		takenAddresses.add(address);

		const id = randomUUID();
		const shop = { id, name: name.trim(), status: 'active', main: false };
		shopsByTenant.set(tenantId, [...(shopsByTenant.get(tenantId) ?? []), shop]);
		const response: MockResponse = {
			status: 201,
			json: { shop_id: id, name: shop.name, status: shop.status, storefront_url: `https://${address}` }
		};
		if (replayKey) replays.set(replayKey, response);
		return response;
	}

	const mainShopOf = (owner: Owner) => `${owner.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;

	/** Which tenant owns this shop (main shop or one created through POST /v1/shops), or null. */
	function tenantOfShop(shopId: string): string | null {
		for (const o of OWNERS) {
			if (mainShopOf(o) === shopId) return o.tenantId;
			if (shopsByTenant.get(o.tenantId)?.some((s) => s.id === shopId)) return o.tenantId;
		}
		return null;
	}

	function newClaimCode(): string {
		const part = () =>
			Array.from({ length: 3 }, () => CLAIM_ALPHABET[randomInt(CLAIM_ALPHABET.length)]).join('');
		return `${part()}-${part()}-${part()}`;
	}

	/** POST /v1/shops/{id}/installation-claim-codes. Session required, and the shop must be the caller's. */
	function issueClaim(tenantId: string, shopId: string): MockResponse {
		const owner = tenantOfShop(shopId);
		if (!owner) return platformError(404, 'not_found', 'not found');
		if (owner !== tenantId) return platformError(403, 'forbidden', 'forbidden');
		let code = newClaimCode();
		while (claims.has(code)) code = newClaimCode();
		const expiresAt = now() + CLAIM_TTL_MS;
		claims.set(code, { shopId, tenantId, expiresAt, used: false });
		return { status: 201, json: { claim_code: code, expires_at: new Date(expiresAt).toISOString() } };
	}

	/** POST /v1/installations/redeem-claim-code. This is the POS calling, so there is no cookie. */
	function redeemClaim(req: MockRequest): MockResponse {
		if (!(req.contentType ?? '').toLowerCase().startsWith('application/json')) {
			return platformError(415, 'invalid_request', 'Content-Type must be application/json');
		}
		let raw = '';
		try {
			const parsed: unknown = JSON.parse(req.body ?? '');
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			const value = (parsed as Record<string, unknown>).claim_code;
			if (typeof value !== 'string' || !value.trim()) throw new Error('missing code');
			raw = value;
		} catch {
			return platformError(400, 'invalid_request', 'claim_code is required');
		}
		const claim = claims.get(raw.trim().toUpperCase());
		if (!claim) return platformError(404, 'not_found', 'not found');
		if (claim.used || now() > claim.expiresAt) {
			return platformError(410, 'gone', 'claim code expired or already used');
		}
		claim.used = true;
		return { status: 200, json: { shop_id: claim.shopId, installation_id: randomUUID() } };
	}

	// step4: what Sync's /v1/sync/monitor/scope answers. Sync forwards the cookie to Platform's
	// monitor-access: it needs MFA and a shop of the session's own tenant. Anything else is a 403.
	function monitorScope(cookie: string | undefined, shopId: string) {
		const session = sessions.get(sessionIdFrom(cookie) ?? '');
		if (!session || session.assurance !== 'mfa') return null;
		if (tenantOfShop(shopId) !== session.tenantId) return null;
		return { tenant: session.tenantId, shop: shopId, stream: 'monitor' };
	}

	function snapshotFor(shopId: string) {
		const list = sales.get(shopId) ?? [];
		const totals: Record<string, string> = {};
		for (const sale of list) totals[sale.currency] = String(Number(totals[sale.currency] ?? '0') + Number(sale.total_minor));
		return {
			generation: 'mock-gen',
			cursor: `${list.length}/live`,
			body: {
				status: 'live',
				stock: [],
				recent_sales: list.slice(0, 50),
				sales_totals_minor: totals,
				last_seen_at: new Date(now()).toISOString(),
				...(list[0] ? { as_of: list[0].occurred_at } : {})
			}
		};
	}

	function pushSale(req: MockRequest): MockResponse {
		let input: Record<string, unknown>;
		try {
			const parsed: unknown = JSON.parse(req.body ?? '');
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			input = parsed as Record<string, unknown>;
		} catch {
			return platformError(400, 'invalid_request', 'invalid JSON');
		}
		const { shop_id, order_id, currency, total_minor } = input;
		if (
			typeof shop_id !== 'string' || typeof order_id !== 'string' || !order_id ||
			typeof currency !== 'string' || currency.length !== 3 ||
			typeof total_minor !== 'string' || !/^-?\d+$/.test(total_minor)
		) {
			return platformError(400, 'invalid_request', 'shop_id, order_id, currency and total_minor are required');
		}
		const list = sales.get(shop_id) ?? [];
		if (!list.some((s) => s.order_id === order_id)) {
			list.unshift({ order_id, currency, total_minor, occurred_at: new Date(now()).toISOString() });
			sales.set(shop_id, list);
		}
		return { status: 201, json: { ok: true } };
	}

	function handle(req: MockRequest): MockResponse {
		const method = req.method.toUpperCase();
		const session = sessions.get(sessionIdFrom(req.cookie) ?? '');

		if (method === 'POST' && req.path === '/__mock/reset') {
			reset();
			return { status: 200, json: { ok: true } };
		}

		if (method === 'GET' && req.path === '/pos/v1/tenant-by-phone') {
			const phone = new URLSearchParams(req.query ?? '').get('phone') ?? '';
			if (!E164.test(phone)) return platformError(400, 'invariant_violated', 'invalid phone number');
			const owner = OWNERS.find((o) => o.phone === phone);
			if (!owner) return platformError(404, 'not_found', 'not found');
			return { status: 200, json: { tenant_id: owner.tenantId, phone } };
		}

		if (method === 'POST' && req.path === '/v1/sign-in') return signIn(req);

		if (method === 'GET' && req.path === '/v1/sessions/current') {
			if (!session) return iamError(401, 'unauthorized');
			return {
				status: 200,
				json: {
					tenant_id: session.tenantId,
					assurance: session.assurance,
					email_verification_required: false,
					account_recovery_enabled: true
				}
			};
		}

		if (method === 'POST' && req.path === '/v1/sessions/logout') {
			const id = sessionIdFrom(req.cookie);
			if (id) sessions.delete(id);
			return {
				status: 204,
				headers: { 'Set-Cookie': `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict` }
			};
		}

		if (method === 'POST' && req.path === '/v1/shops') {
			if (!session) return iamError(401, 'unauthorized');
			return createShop(req, session.tenantId);
		}

		// step3
		const claimMatch = /^\/v1\/shops\/([^/]+)\/installation-claim-codes$/.exec(req.path);
		if (method === 'POST' && claimMatch) {
			if (!session) return iamError(401, 'unauthorized');
			let shopId = claimMatch[1];
			try {
				shopId = decodeURIComponent(shopId);
			} catch {
				// keep the raw id: it will simply not be found
			}
			return issueClaim(session.tenantId, shopId);
		}
		if (method === 'POST' && req.path === '/v1/installations/redeem-claim-code') return redeemClaim(req);

		// step4
		if (method === 'POST' && req.path === '/__mock/sale') return pushSale(req);
		if (method === 'GET' && req.path === '/v1/sync/monitor/scope') {
			const shop = new URLSearchParams(req.query ?? '').get('shop') ?? '';
			const scope = monitorScope(req.cookie, shop);
			if (!scope) {
				return { status: 403, json: { ok: false, error: { code: 'permission_denied', message: 'shop monitoring access denied' } } };
			}
			return { status: 200, json: { ok: true, data: scope } };
		}

		const tenantMatch = /^\/v1\/tenants\/([^/]+)$/.exec(req.path);
		if (method === 'GET' && tenantMatch) {
			if (!session) return iamError(401, 'unauthorized');
			const owner = OWNERS.find((o) => o.tenantId === tenantMatch[1]);
			if (!owner) return platformError(404, 'not_found', 'not found');
			if (owner.tenantId !== session.tenantId) return platformError(403, 'forbidden', 'forbidden');
			const mainShop = `${owner.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
			return {
				status: 200,
				json: {
					tenant_id: owner.tenantId,
					display_name: owner.storeName,
					status: 'active',
					main_shop_id: mainShop,
					shops: [{ id: mainShop, name: owner.storeName, status: 'active', main: true }, ...(shopsByTenant.get(owner.tenantId) ?? [])]
				}
			};
		}

		return platformError(404, 'not_found', 'not found');
	}

	return { handle, reset, monitorScope, snapshotFor };
}
