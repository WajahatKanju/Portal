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
import { randomBytes, randomInt, randomUUID } from 'node:crypto'; // step3
import { normalizeHost, previewSlug, validateDraft } from '../../src/lib/shop/domain'; // step1

export const COOKIE_NAME = 'mock-iam-session';
export const PASSWORD = 'correct-horse';
export const TOTP_CODE = '123456';

// step3: claim codes are one-time and short-lived, like Platform's.
export const CLAIM_TTL_MS = 5 * 60_000;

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
	const claims = new Map<string, { shopId: string; tenantId: string; expiresAt: number; installationId?: string; requestSecret?: string; apiKey?: string }>();
	// step4: sales the POS "sent" per shop, newest first, as Sync's monitor snapshot would list them
	const sales = new Map<string, Array<{ order_id: string; currency: string; total_minor: string; occurred_at: string }>>();
	// step5: TOTP enrolment state per tenant
	const totpSecrets = new Map<string, string>(); // tenantId -> base32 secret
	const totpEnabled = new Map<string, boolean>(); // tenantId -> MFA enabled
	// step5: WhatsApp state per tenant
	const whatsappStatus = new Map<string, { configured: boolean; enabled: boolean; linkedDevice: boolean; pairingAvailable: boolean }>();
	const whatsappPairing = new Map<string, { state: string; qrPng: string | null; polling: boolean }>();
	// step5: WhatsApp message queue per shop (mock only — preview of queued/sent/delivered)
	const messageQueue = new Map<string, Array<{ eventId: string; orderId: string; kind: string; status: string; recipientHint: string; dispatchedAt: string | null; createdAt: string }>>();

	function reset() {
		sessions.clear();
		failures.clear();
		shopsByTenant.clear();
		takenAddresses.clear();
		replays.clear();
		claims.clear();
		sales.clear(); // step4
		totpSecrets.clear();
		totpEnabled.clear();
		whatsappStatus.clear();
		whatsappPairing.clear();
		messageQueue.clear(); // step5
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
		const needsTotp = owner.totp || totpEnabled.get(owner.tenantId) === true;
		if (needsTotp) {
			if (!totp) return iamError(401, 'authenticator_required');
			if (totp !== TOTP_CODE) return bad();
		}

		failures.delete(phone);
		const id = randomUUID();
		const assurance = needsTotp ? 'mfa' : 'password';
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
		// This matches Platform's production contract: 16 random bytes encoded as
		// 32 lowercase hex characters. Desktop and terminal-host both validate it.
		return randomBytes(16).toString('hex');
	}

	// step5: base32 (RFC 4648) for TOTP secrets
	const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
	function toBase32(bytes: number[]): string {
		let out = '';
		let buffer = 0;
		let bitsLeft = 0;
		for (const byte of bytes) {
			buffer = (buffer << 8) | byte;
			bitsLeft += 8;
			while (bitsLeft >= 5) {
				out += BASE32[(buffer >> (bitsLeft - 5)) & 31];
				bitsLeft -= 5;
			}
		}
		if (bitsLeft > 0) out += BASE32[(buffer << (5 - bitsLeft)) & 31];
		return out;
	}
	function randomByteList(n: number): number[] {
		const out: number[] = [];
		for (let i = 0; i < n; i++) out.push(randomInt(256));
		return out;
	}
	function totpUri(tenantId: string, secret: string): string {
		const issuer = encodeURIComponent('Portal');
		const account = encodeURIComponent(tenantId);
		return `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}`;
	}

	// step5: TOTP start — generates a secret and returns the otpauth URI
	function totpStart(tenantId: string): MockResponse {
		const secret = toBase32(randomByteList(20));
		totpSecrets.set(tenantId, secret);
		return { status: 200, json: { otpauth_uri: totpUri(tenantId, secret) } };
	}

	// step5: TOTP confirm — accepts only TOTP_CODE, upgrades the session to MFA
	function totpConfirm(sessionId: string, code: string): MockResponse {
		const session = sessions.get(sessionId);
		if (!session) return iamError(401, 'invalid_credentials');
		if (!/^\d{6}$/.test(code)) return iamError(400, 'invalid_request');
		if (!totpSecrets.has(session.tenantId)) return iamError(400, 'invalid_request');
		if (code !== TOTP_CODE) return iamError(401, 'invalid_credentials');
		totpEnabled.set(session.tenantId, true);
		const id = randomUUID();
		sessions.set(id, { tenantId: session.tenantId, assurance: 'mfa' });
		sessions.delete(sessionId);
		return {
			status: 200,
			json: { assurance: 'mfa' },
			headers: { 'Set-Cookie': `${COOKIE_NAME}=${id}; Path=/; HttpOnly; SameSite=Strict` }
		};
	}

	// step5: WhatsApp status for a tenant
	function whatsAppStatusOf(tenantId: string): MockResponse {
		const st = whatsappStatus.get(tenantId);
		if (!st) {
			// default: not configured, pairing available
			const def = { configured: false, enabled: false, linkedDevice: false, pairingAvailable: true };
			whatsappStatus.set(tenantId, def);
			return { status: 200, json: def };
		}
		return { status: 200, json: st };
	}

	// step5: WhatsApp update — toggle enabled and consent flags
	function whatsAppUpdate(tenantId: string, body: { enabled?: boolean; transactional_consent?: boolean; opt_out_policy?: boolean }): MockResponse {
		const st = whatsappStatus.get(tenantId) ?? { configured: false, enabled: false, linkedDevice: false, pairingAvailable: true };
		const next = { ...st, enabled: body.enabled ?? st.enabled, configured: true };
		whatsappStatus.set(tenantId, next);
		return { status: 200, json: next };
	}

	// step5: WhatsApp pairing status — returns current pairing state and QR
	function whatsAppPairingStatus(tenantId: string): MockResponse {
		const pairing = whatsappPairing.get(tenantId);
		if (!pairing) {
			const def = { state: 'idle', qrPng: null };
			whatsappPairing.set(tenantId, def);
			return { status: 200, json: def };
		}
		return { status: 200, json: { state: pairing.state, qrPng: pairing.qrPng } };
	}

	// step5: WhatsApp start pairing — creates a pairing session with a QR code
	function whatsAppStartPairing(tenantId: string): MockResponse {
		// generate a fake QR payload (base64 PNG placeholder — a real QR would be rendered client-side from the otpauth-style URI)
		const qrPayload = `whatsapp-pairing:${tenantId}:${randomUUID()}`;
		const qrPng = Buffer.from(qrPayload).toString('base64');
		whatsappPairing.set(tenantId, { state: 'pairing', qrPng, polling: true });
		return { status: 200, json: { state: 'pairing', qrPng } };
	}

	// step5: WhatsApp unlink — clears pairing and configured state
	function whatsAppUnlink(tenantId: string): MockResponse {
		whatsappPairing.delete(tenantId);
		whatsappStatus.set(tenantId, { configured: false, enabled: false, linkedDevice: false, pairingAvailable: true });
		return { status: 200, json: { ok: true } };
	}

	// step5: push a mock WhatsApp message into a shop's queue
	function enqueueMockMessage(shopId: string, kind: string, orderId: string, recipient: string): void {
		const list = messageQueue.get(shopId) ?? [];
		const eventId = randomUUID();
		list.unshift({
			eventId,
			orderId,
			kind,
			status: 'queued',
			recipientHint: recipient.length >= 7 ? `•••• ${recipient.slice(-4)}` : '',
			dispatchedAt: null,
			createdAt: new Date(now()).toISOString()
		});
		messageQueue.set(shopId, list);
	}

	// step5: list a shop's WhatsApp message queue (mock preview)
	function messageQueueOf(shopId: string): MockResponse {
		const list = messageQueue.get(shopId) ?? [];
		return { status: 200, json: { messages: list } };
	}

	// step5: advance a queued message to sent/delivered (mock only — simulates delivery)
	function advanceMockMessage(shopId: string, eventId: string, status: 'sent' | 'delivered' | 'failed'): MockResponse {
		const list = messageQueue.get(shopId);
		if (!list) return { status: 404, json: { error: 'not_found', message: 'message not found' } };
		const idx = list.findIndex((m) => m.eventId === eventId);
		if (idx < 0) return { status: 404, json: { error: 'not_found', message: 'message not found' } };
		list[idx].status = status;
		if (status === 'sent' || status === 'delivered') list[idx].dispatchedAt = new Date(now()).toISOString();
		return { status: 200, json: { ok: true } };
	}

	/** POST /v1/shops/{id}/installation-claim-codes. Session required, and the shop must be the caller's. */
	function issueClaim(tenantId: string, shopId: string): MockResponse {
		const owner = tenantOfShop(shopId);
		if (!owner) return platformError(404, 'not_found', 'not found');
		if (owner !== tenantId) return platformError(403, 'forbidden', 'forbidden');
		let code = newClaimCode();
		while (claims.has(code)) code = newClaimCode();
		const expiresAt = now() + CLAIM_TTL_MS;
		claims.set(code, { shopId, tenantId, expiresAt });
		return { status: 201, json: { claim_code: code, expires_at: new Date(expiresAt).toISOString() } };
	}

	/** POST /v1/installations/redeem-claim-code. This is the POS calling, so there is no cookie. */
	function redeemClaim(req: MockRequest): MockResponse {
		if (!(req.contentType ?? '').toLowerCase().startsWith('application/json')) {
			return platformError(415, 'invalid_request', 'Content-Type must be application/json');
		}
		let raw = '';
		let requestSecret = '';
		try {
			const parsed: unknown = JSON.parse(req.body ?? '');
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			const value = (parsed as Record<string, unknown>).claim_code;
			const proof = (parsed as Record<string, unknown>).request_secret;
			if (typeof value !== 'string' || !/^[a-f0-9]{32}$/i.test(value.trim())) throw new Error('missing code');
			if (typeof proof !== 'string' || !/^[a-f0-9]{64}$/i.test(proof)) throw new Error('missing proof');
			raw = value;
			requestSecret = proof;
		} catch {
			return platformError(400, 'invalid_request', 'claim_code is required');
		}
		const claim = claims.get(raw.trim().toLowerCase());
		if (!claim) return platformError(404, 'not_found', 'not found');
		if (now() > claim.expiresAt) {
			return platformError(410, 'gone', 'claim code expired or already used');
		}
		if (claim.requestSecret && claim.requestSecret !== requestSecret) return platformError(403, 'forbidden', 'not found');
		claim.requestSecret = requestSecret;
		claim.installationId ??= randomUUID();
		const owner = OWNERS.find((candidate) => candidate.tenantId === claim.tenantId)!;
		return {
			status: 200,
			json: {
				installation_id: claim.installationId,
				tenant_id: claim.tenantId,
				shop_id: claim.shopId,
				shop_name: shopsByTenant.get(claim.tenantId)?.find((shop) => shop.id === claim.shopId)?.name ?? owner.storeName,
				main_shop_id: mainShopOf(owner),
				is_main_shop: mainShopOf(owner) === claim.shopId
			}
		};
	}

	/** The second half of terminal-host's managed pairing flow. */
	function claimInstallation(req: MockRequest, installationId: string): MockResponse {
		let requestSecret = '';
		try {
			const parsed = JSON.parse(req.body ?? '') as Record<string, unknown>;
			if (typeof parsed.request_secret !== 'string' || !/^[a-f0-9]{64}$/i.test(parsed.request_secret)) throw new Error('bad proof');
			requestSecret = parsed.request_secret;
		} catch {
			return platformError(400, 'invalid_request', 'request_secret is required');
		}
		const claim = [...claims.values()].find((candidate) => candidate.installationId === installationId);
		if (!claim || claim.requestSecret !== requestSecret) return platformError(403, 'forbidden', 'not found');
		claim.apiKey ??= randomBytes(24).toString('hex');
		return { status: 200, json: { installation_id: installationId, api_key: claim.apiKey } };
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

		// Platform's real route: tenant in the path, body carries only the shop name.
		const tenantShopsMatch = /^\/v1\/tenants\/([^/]+)\/shops$/.exec(req.path);
		if (method === 'POST' && tenantShopsMatch) {
			if (!session) return iamError(401, 'unauthorized');
			let tenantId = tenantShopsMatch[1];
			try {
				tenantId = decodeURIComponent(tenantId);
			} catch {
				// keep the raw id: it will not match the session
			}
			if (tenantId !== session.tenantId) return platformError(403, 'forbidden', 'forbidden');
			let named: Record<string, unknown> = {};
			try {
				const parsed: unknown = JSON.parse(req.body ?? '{}');
				if (typeof parsed === 'object' && parsed !== null) named = parsed as Record<string, unknown>;
			} catch {
				return platformError(400, 'invalid_request', 'invalid JSON');
			}
			return createShop(
				{ ...req, body: JSON.stringify({ name: named.name, domain_type: 'subdomain' }) },
				session.tenantId
			);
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
		const installationClaimMatch = /^\/v1\/installations\/([^/]+)\/claim$/.exec(req.path);
		if (method === 'POST' && installationClaimMatch) return claimInstallation(req, installationClaimMatch[1]);

		// step5: TOTP enrolment
		if (method === 'POST' && req.path === '/v1/mfa/totp/start') {
			if (!session) return iamError(401, 'unauthorized');
			return totpStart(session.tenantId);
		}
		if (method === 'POST' && req.path === '/v1/mfa/totp/confirm') {
			if (!session) return iamError(401, 'unauthorized');
			let body: { code?: string } = {};
			try { body = JSON.parse(req.body ?? '{}'); } catch { return iamError(400, 'invalid_request'); }
			return totpConfirm(sessionIdFrom(req.cookie) ?? '', String(body.code ?? ''));
		}

		// step5: WhatsApp
		const whatsappMatch = /^\/v1\/tenants\/([^/]+)\/whatsapp(\/pairing)?$/.exec(req.path);
		if (whatsappMatch) {
			if (!session) return iamError(401, 'unauthorized');
			const tenantId = whatsappMatch[1];
			if (tenantId !== session.tenantId) return iamError(403, 'forbidden');
			const hasPairing = whatsappMatch[2] === '/pairing';
			if (method === 'GET' && !hasPairing) return whatsAppStatusOf(tenantId);
			if (method === 'PUT' && !hasPairing) {
				let body: { enabled?: boolean; transactional_consent?: boolean; opt_out_policy?: boolean } = {};
				try { body = JSON.parse(req.body ?? '{}'); } catch { return platformError(400, 'invalid_request', 'invalid JSON'); }
				return whatsAppUpdate(tenantId, body);
			}
			if (method === 'POST' && hasPairing) return whatsAppStartPairing(tenantId);
			if (method === 'GET' && hasPairing) return whatsAppPairingStatus(tenantId);
			if (method === 'DELETE' && hasPairing) return whatsAppUnlink(tenantId);
			return platformError(404, 'not_found', 'not found');
		}

		// step4
		if (method === 'POST' && req.path === '/__mock/sale') {
			const res = pushSale(req);
			// step5: when a sale lands, enqueue a mock WhatsApp order confirmation
			try {
				const input = JSON.parse(req.body ?? '{}');
				if (typeof input.shop_id === 'string' && typeof input.order_id === 'string') {
					enqueueMockMessage(input.shop_id, 'order_confirmation', input.order_id, '+923001234567');
				}
			} catch { /* ignore malformed bodies for the side effect */ }
			return res;
		}

		// step5: mock message queue controls
		if (method === 'POST' && req.path === '/__mock/enqueue') {
			if (!session) return iamError(401, 'unauthorized');
			let body: { shop_id?: string; kind?: string; order_id?: string; recipient?: string } = {};
			try { body = JSON.parse(req.body ?? '{}'); } catch { return platformError(400, 'invalid_request', 'invalid JSON'); }
			if (!body.shop_id || !body.kind || !body.order_id) return platformError(400, 'invalid_request', 'shop_id, kind and order_id are required');
			enqueueMockMessage(body.shop_id, body.kind, body.order_id, body.recipient ?? '+923001234567');
			return { status: 201, json: { ok: true } };
		}
		const msgMatch = /^\/__mock\/messages\/([^/]+)(\/advance\/([^/]+)\/(sent|delivered|failed))?$/.exec(req.path);
		if (msgMatch) {
			if (!session) return iamError(401, 'unauthorized');
			const shopId = msgMatch[1];
			if (msgMatch[2]) {
				return advanceMockMessage(shopId, msgMatch[3], msgMatch[4] as 'sent' | 'delivered' | 'failed');
			}
			return messageQueueOf(shopId);
		}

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

	return { handle, reset, monitorScope, snapshotFor, totpStart, totpConfirm, whatsAppStatusOf, whatsAppUpdate, whatsAppPairingStatus, whatsAppStartPairing, whatsAppUnlink, enqueueMockMessage, messageQueueOf, advanceMockMessage };
}
