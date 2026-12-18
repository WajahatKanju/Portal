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
import { BRANCHES, branchFor, buildCatalog, buildHistory, buildShelf, type HistoryExpense, type HistoryTreasury } from './history';
import { randomBytes, randomInt, randomUUID } from 'node:crypto'; // step3
import { normalizeHost, previewSlug, validateDraft } from '../../src/lib/shop/domain'; // step1
import { createOwnerMessaging } from './owner-messaging';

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

// ---- local demo data -------------------------------------------------------
// The mock carries a richer shape than Sync's confirmed sale contract so the UI
// can be built and reviewed locally. The extra fields are optional everywhere
// the portal reads them; production simply does not send them yet.
interface OrderLineRecord {
	sku: string;
	name: string;
	quantity: number;
	unit_price_minor: string;
	product?: string;
	variant?: string;
}
interface OrderRecord {
	order_id: string;
	customer: string;
	status: 'settled' | 'correction' | 'voided';
	currency: string;
	total_minor: string;
	occurred_at: string;
	payment_method: string;
	lines: OrderLineRecord[];
}
interface StockRecord {
	sku: string;
	name: string;
	location: string;
	on_hand: string;
	reserved: string;
	available: string;
	updated_at: string;
}
interface CatalogRecord {
	id: string;
	name: string;
	sku: string;
	price_minor: string;
	cost_minor: string;
	category: string;
	picture: string;
	unit: string;
	low_at: string;
	updated_at: string;
	product?: string;
	variant?: string;
}
interface StaffRecord {
	id: string;
	name: string;
	phone: string;
	role: string;
	shop_ids: string[];
	active: boolean;
	pin_set: boolean;
	added_at: string;
}
interface InstallationRecord {
	installation_id: string;
	status: string;
}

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

export function createMockEdge(options: { now?: () => number; /** Three weeks of sales, expenses and treasury per shop. Off in tests, on for `dev:mock-iam`. */ history?: boolean } = {}) {
	const now = options.now ?? Date.now; // step3: tests move this clock to expire claim codes
	const sessions = new Map<string, { tenantId: string; assurance: string; expiresAt: number }>();
	const failures = new Map<string, number>();
	/** A session past its lifetime is gone, exactly as IAM treats it. */
	const liveSession = (id: string) => {
		const found = sessions.get(id);
		if (found && found.expiresAt <= now()) {
			sessions.delete(id);
			return undefined;
		}
		return found;
	};
	// step1: shops added through POST /v1/shops (per tenant), the addresses they took, and the
	// answers already given for an Idempotency-Key, so a retry returns the same shop.
	const shopsByTenant = new Map<string, Array<{ id: string; name: string; status: string; main: boolean }>>();
	const takenAddresses = new Set<string>();
	const replays = new Map<string, MockResponse>();
	// step3: one-time POS claim codes, keyed by code
	const claims = new Map<string, { shopId: string; tenantId: string; expiresAt: number; installationId?: string; requestSecret?: string; apiKey?: string }>();
	// step5: TOTP enrolment state per tenant
	const totpSecrets = new Map<string, string>(); // tenantId -> base32 secret
	const totpEnabled = new Map<string, boolean>(); // tenantId -> MFA enabled
	// step5: WhatsApp state per tenant
	const whatsappStatus = new Map<string, { configured: boolean; enabled: boolean; linkedDevice: boolean; pairingAvailable: boolean }>();
	const whatsappPairing = new Map<string, { state: string; qrPng: string | null; polling: boolean }>();
	// step5: WhatsApp message queue per shop (mock only — preview of queued/sent/delivered)
	const messageQueue = new Map<string, Array<{ eventId: string; orderId: string; kind: string; status: string; recipientHint: string; dispatchedAt: string | null; expiresAt: string; createdAt: string }>>();
	// step6: shop data the local UI needs: orders (sales), stock, staff, linked hosts.
	const orderBook = new Map<string, OrderRecord[]>();
	const stockBook = new Map<string, StockRecord[]>();
	const catalogBook = new Map<string, CatalogRecord[]>();
	const staffBook = new Map<string, StaffRecord[]>();
	const expenseBook = new Map<string, HistoryExpense[]>();
	const treasuryBook = new Map<string, HistoryTreasury>();
	const installationsByShop = new Map<string, InstallationRecord[]>();
	let revision = 0; // bumped whenever a snapshot-visible value changes
	const ownerMessaging = createOwnerMessaging(tenantOfShop);

	function reset() {
		sessions.clear();
		failures.clear();
		shopsByTenant.clear();
		takenAddresses.clear();
		replays.clear();
		claims.clear();
		totpSecrets.clear();
		totpEnabled.clear();
		whatsappStatus.clear();
		whatsappPairing.clear();
		messageQueue.clear(); // step5
		orderBook.clear(); // step6
		stockBook.clear();
		catalogBook.clear();
		staffBook.clear();
		expenseBook.clear();
		treasuryBook.clear();
		installationsByShop.clear();
		revision = 0;
		ownerMessaging.reset();
		seedBranches();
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
		// Ticking "keep me signed in" lasts 24 hours and survives closing the browser; otherwise 8 hours, this tab session.
		const remember = input.remember === true;
		const lifetimeMs = (remember ? 24 : 8) * 3600_000;
		const expiresAt = now() + lifetimeMs;
		sessions.set(id, { tenantId: owner.tenantId, assurance, expiresAt });
		return {
			status: 200,
			json: {
				access_token: `mock-${id}`,
				expires_at: new Date(expiresAt).toISOString(),
				step_up_required: false,
				assurance
			},
			headers: {
				'Set-Cookie': `${COOKIE_NAME}=${id}; Path=/; HttpOnly; SameSite=Strict${remember ? `; Max-Age=${lifetimeMs / 1000}` : ''}`
			}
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
		ensureDemo(id); // step6: a new shop starts with readable demo data locally
		const response: MockResponse = {
			status: 201,
			json: { shop_id: id, name: shop.name, status: shop.status, storefront_url: `https://${address}` }
		};
		if (replayKey) replays.set(replayKey, response);
		return response;
	}

	/** With history on, the second owner is a supermarket chain; its main shop is the first branch. */
	const chainOwner = (owner: Owner) => Boolean(options.history) && owner.totp;
	const businessName = (owner: Owner) => (chainOwner(owner) ? 'Al-Noor Supermarkets' : owner.storeName);
	const mainShopName = (owner: Owner) => (chainOwner(owner) ? BRANCHES['1'].name : owner.storeName);

	/** The chain's other branches exist from the start, like a real multi-branch business. */
	function seedBranches() {
		if (!options.history) return;
		for (const o of OWNERS.filter(chainOwner)) {
			const prefix = o.tenantId.slice(0, 2);
			shopsByTenant.set(o.tenantId, ['2', '3', '4'].map((n) => ({ id: `${prefix}000000-0000-4000-8000-00000000000${n}`, name: BRANCHES[n].name, status: 'active', main: false })));
		}
	}
	seedBranches();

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
		const session = liveSession(sessionId);
		if (!session) return iamError(401, 'invalid_credentials');
		if (!/^\d{6}$/.test(code)) return iamError(400, 'invalid_request');
		if (!totpSecrets.has(session.tenantId)) return iamError(400, 'invalid_request');
		if (code !== TOTP_CODE) return iamError(401, 'invalid_credentials');
		totpEnabled.set(session.tenantId, true);
		const id = randomUUID();
		sessions.set(id, { tenantId: session.tenantId, assurance: 'mfa', expiresAt: session.expiresAt });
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
			expiresAt: new Date(now() + 24 * 3600_000).toISOString(),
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
		// Platform's Bind is idempotent for the same proof: a POS retry gets the same
		// installation. A different proof cannot take the code over.
		if (claim.requestSecret && claim.requestSecret !== requestSecret) {
			return platformError(403, 'forbidden', 'not found');
		}
		claim.requestSecret = requestSecret;
		claim.installationId ??= randomUUID();
		const owner = OWNERS.find((candidate) => candidate.tenantId === claim.tenantId)!;
		const hosts = installationsByShop.get(claim.shopId) ?? [];
		if (!hosts.some((row) => row.installation_id === claim.installationId)) {
			hosts.push({ installation_id: claim.installationId!, status: 'active' });
			installationsByShop.set(claim.shopId, hosts);
			revision += 1;
		}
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
		const session = liveSession(sessionIdFrom(cookie) ?? '');
		if (!session || session.assurance !== 'mfa') return null;
		if (tenantOfShop(shopId) !== session.tenantId) return null;
		return { tenant: session.tenantId, shop: shopId, stream: 'monitor' };
	}

	const ownerOfShop = (shopId: string): Owner | undefined =>
		OWNERS.find((owner) => mainShopOf(owner) === shopId) ??
		OWNERS.find((owner) => shopsByTenant.get(owner.tenantId)?.some((shop) => shop.id === shopId));

	const shopNameOf = (shopId: string): string => {
		for (const owner of OWNERS) {
			if (mainShopOf(owner) === shopId) return mainShopName(owner);
			const created = shopsByTenant.get(owner.tenantId)?.find((shop) => shop.id === shopId);
			if (created) return created.name;
		}
		return 'Mock Shop';
	};

	/** Deterministic demo data, anchored to the mock clock. Idempotent per shop. */
	function ensureDemo(shopId: string): void {
		const owner = ownerOfShop(shopId);
		if (!owner) return; // never invent data for an unknown shop
		if (orderBook.has(shopId) || stockBook.has(shopId)) return;

		const at = (minutesAgo: number) => new Date(now() - minutesAgo * 60_000).toISOString();
		const line = (sku: string, name: string, quantity: number, unit: number): OrderLineRecord => ({
			sku,
			name,
			quantity,
			unit_price_minor: String(unit)
		});
		let seq = 1000;
		const order = (
			minutesAgo: number,
			lines: OrderLineRecord[],
			status: OrderRecord['status'],
			payment: string,
			customer = 'Walk-in'
		): OrderRecord => {
			seq += 1;
			const total = lines.reduce((sum, item) => sum + BigInt(item.quantity) * BigInt(item.unit_price_minor), 0n);
			return {
				order_id: `ORD-${seq}`,
				customer,
				status,
				currency: 'PKR',
				total_minor: total.toString(),
				occurred_at: at(minutesAgo),
				payment_method: payment,
				lines
			};
		};

		orderBook.set(shopId, [
			order(3, [line('NB-A5', 'A5 notebook', 2, 500), line('PEN-B2', 'Ballpoint pen', 1, 300)], 'settled', 'Cash'),
			order(14, [line('TEA-500', 'Tea 500 g', 1, 1850)], 'settled', 'Card', 'Sana'),
			order(26, [line('A4-REAM', 'A4 paper ream', 1, 1800), line('PEN-B2', 'Ballpoint pen', 3, 300)], 'settled', 'Cash'),
			order(38, [line('STAPLER', 'Stapler', 1, 900)], 'correction', 'Cash', 'Bilal'),
			order(51, [line('MUG-CER', 'Ceramic mug', 2, 650), line('TEA-500', 'Tea 500 g', 1, 1850)], 'settled', 'Card'),
			order(74, [line('A5-NOTE', 'A5 notebook', 4, 500)], 'settled', 'Credit', 'Account customer')
		]);

		stockBook.set(shopId, [
			{ sku: 'NB-A5', name: 'A5 notebook', location: 'Main shelf', on_hand: '42', reserved: '0', available: '42', updated_at: at(3) },
			{ sku: 'PEN-B2', name: 'Ballpoint pen', location: 'Counter', on_hand: '3', reserved: '0', available: '3', updated_at: at(14) },
			{ sku: 'TEA-500', name: 'Tea 500 g', location: 'Main shelf', on_hand: '18', reserved: '2', available: '16', updated_at: at(14) },
			{ sku: 'A4-REAM', name: 'A4 paper ream', location: 'Store room', on_hand: '25', reserved: '0', available: '25', updated_at: at(26) },
			{ sku: 'STAPLER', name: 'Stapler', location: 'Counter', on_hand: '7', reserved: '0', available: '7', updated_at: at(38) },
			{ sku: 'MUG-CER', name: 'Ceramic mug', location: 'Main shelf', on_hand: '1', reserved: '0', available: '1', updated_at: at(51) },
			{ sku: 'A5-NOTE', name: 'A5 notebook', location: 'Store room', on_hand: '12', reserved: '0', available: '12', updated_at: at(74) }
		]);

		staffBook.set(shopId, [
			{ id: `stf-${shopId.slice(0, 8)}-1`, name: 'Bilal Ahmed', phone: '+923001112233', role: 'manager', shop_ids: [shopId], active: true, pin_set: true, added_at: at(60 * 24 * 120) },
			{ id: `stf-${shopId.slice(0, 8)}-2`, name: 'Sana Iqbal', phone: '+923004445566', role: 'cashier', shop_ids: [shopId], active: true, pin_set: true, added_at: at(60 * 24 * 40) },
			{ id: `stf-${shopId.slice(0, 8)}-3`, name: 'Omar Farooq', phone: '+923007778899', role: 'cashier', shop_ids: [shopId], active: false, pin_set: false, added_at: at(60 * 24 * 12) }
		]);
		catalogBook.set(shopId, [
			{ id: 'rice', name: 'Basmati Rice 5 kg', sku: 'rice', price_minor: '245000', cost_minor: '210000', category: 'Grocery', picture: '🍚', unit: 'bag', low_at: '10', updated_at: at(3) },
			{ id: 'flour', name: 'Wheat Flour 10 kg', sku: 'flour', price_minor: '165000', cost_minor: '148000', category: 'Grocery', picture: '🌾', unit: 'bag', low_at: '8', updated_at: at(14) },
			{ id: 'sugar', name: 'Sugar 1 kg', sku: 'sugar', price_minor: '18000', cost_minor: '16200', category: 'Grocery', picture: '🧂', unit: 'pack', low_at: '10', updated_at: at(26) },
			{ id: 'oil', name: 'Cooking Oil 1 L', sku: 'oil', price_minor: '56000', cost_minor: '50500', category: 'Grocery', picture: '🌻', unit: 'bottle', low_at: '8', updated_at: at(38) },
			{ id: 'daal', name: 'Daal Chana 1 kg', sku: 'daal', price_minor: '34000', cost_minor: '29000', category: 'Grocery', picture: '🫘', unit: 'pack', low_at: '6', updated_at: at(51) },
			{ id: 'tea', name: 'Green Tea, 100 bags', sku: 'tea', price_minor: '62000', cost_minor: '49500', category: 'Drinks', picture: '🍵', unit: 'box', low_at: '10', updated_at: at(74) },
			{ id: 'juice', name: 'Mango Juice 1 L', sku: 'juice', price_minor: '29000', cost_minor: '24000', category: 'Drinks', picture: '🧃', unit: 'carton', low_at: '12', updated_at: at(3) },
			{ id: 'water', name: 'Mineral Water 1.5 L', sku: 'water', price_minor: '10000', cost_minor: '7000', category: 'Drinks', picture: '💧', unit: 'bottle', low_at: '24', updated_at: at(14) },
			{ id: 'milk', name: 'Fresh Milk 1 L', sku: 'milk', price_minor: '27000', cost_minor: '24500', category: 'Dairy & eggs', picture: '🥛', unit: 'pack', low_at: '10', updated_at: at(26) },
			{ id: 'eggs', name: 'Eggs, dozen', sku: 'eggs', price_minor: '33000', cost_minor: '29500', category: 'Dairy & eggs', picture: '🥚', unit: 'tray', low_at: '6', updated_at: at(38) },
			{ id: 'butter', name: 'Butter 200 g', sku: 'butter', price_minor: '52000', cost_minor: '45000', category: 'Dairy & eggs', picture: '🧈', unit: 'pack', low_at: '5', updated_at: at(51) },
			{ id: 'bread', name: 'Sandwich Bread', sku: 'bread', price_minor: '18000', cost_minor: '13000', category: 'Bakery', picture: '🍞', unit: 'loaf', low_at: '6', updated_at: at(74) },
			{ id: 'rusk', name: 'Cake Rusk 500 g', sku: 'rusk', price_minor: '38000', cost_minor: '26000', category: 'Bakery', picture: '🍪', unit: 'pack', low_at: '5', updated_at: at(3) },
			{ id: 'apple', name: 'Swat Apples', sku: 'apple', price_minor: '32000', cost_minor: '23000', category: 'Fruit', picture: '🍎', unit: 'kg', low_at: '15', updated_at: at(14) },
			{ id: 'peach', name: 'Peaches', sku: 'peach', price_minor: '28000', cost_minor: '20000', category: 'Fruit', picture: '🍑', unit: 'kg', low_at: '15', updated_at: at(26) },
			{ id: 'soap', name: 'Bath Soap', sku: 'soap', price_minor: '14000', cost_minor: '11200', category: 'Household', picture: '🧼', unit: 'bar', low_at: '12', updated_at: at(38) },
			{ id: 'powder', name: 'Washing Powder 1 kg', sku: 'powder', price_minor: '48000', cost_minor: '40500', category: 'Household', picture: '🧺', unit: 'pack', low_at: '6', updated_at: at(51) },
			{ id: 'shirt', name: 'Cotton T-Shirt', sku: 'shirt', price_minor: '950000', cost_minor: '620000', category: 'Clothing', picture: '👕', unit: 'piece', low_at: '3', updated_at: at(74) }
		]);
		if (options.history) {
			// A chain: every branch gets its own sales, shelves, expenses and counters, not the small fixed demo.
			const branch = branchFor(shopId);
			const history = buildHistory(shopId, now());
			orderBook.set(shopId, history.orders);
			expenseBook.set(shopId, history.expenses);
			treasuryBook.set(shopId, history.treasury);
			catalogBook.set(shopId, buildCatalog(now()));
			stockBook.set(shopId, buildShelf(shopId, now()));
			installationsByShop.set(shopId, branch.counters.map((c) => ({ installation_id: `${shopId.slice(-1)}-${c.id}`, status: 'active' })));
		}
		installationsByShop.set(shopId, installationsByShop.get(shopId) ?? []);
		revision += 1;
	}

	function wireStock(shopId: string): unknown[] {
		ensureDemo(shopId);
		return (stockBook.get(shopId) ?? []).map((row) => ({
			sku: row.sku,
			name: row.name,
			location: row.location,
			on_hand: row.on_hand,
			reserved: row.reserved,
			available: row.available,
			updated_at: row.updated_at
		}));
	}

function wireSales(shopId: string): unknown[] {
	ensureDemo(shopId);
	return (orderBook.get(shopId) ?? []).slice(0, options.history ? 600 : 50);
}

function wireCatalog(shopId: string): unknown[] {
	ensureDemo(shopId);
	return (catalogBook.get(shopId) ?? []).map((row) => ({
		id: row.id,
		name: row.name,
		sku: row.sku,
		price_minor: row.price_minor,
		cost_minor: row.cost_minor,
		category: row.category,
		picture: row.picture,
		unit: row.unit,
		low_at: row.low_at,
		updated_at: row.updated_at,
		...(row.product ? { product: row.product } : {}),
		...(row.variant ? { variant: row.variant } : {})
	}));
}

function snapshotFor(shopId: string) {
		ensureDemo(shopId);
		const list = orderBook.get(shopId) ?? [];
		const totals: Record<string, string> = {};
		for (const sale of list) {
			totals[sale.currency] = (BigInt(totals[sale.currency] ?? '0') + BigInt(sale.total_minor)).toString();
		}
		const notes = (messageQueue.get(shopId) ?? []).slice(0, 20).map((message) => ({
			event_id: message.eventId,
			order_id: message.orderId,
			kind: message.kind,
			status: message.status,
			recipient_hint: message.recipientHint,
			dispatched_at: message.dispatchedAt,
			expires_at: message.expiresAt
		}));
		return {
			generation: 'mock-gen',
			cursor: `${revision}/${list.length}/live`,
			body: {
				status: 'live',
				stock: wireStock(shopId),
				recent_sales: wireSales(shopId),
				catalog: wireCatalog(shopId),
				...(options.history ? { expenses: expenseBook.get(shopId) ?? [], treasury: treasuryBook.get(shopId) } : {}),
				sales_totals_minor: totals,
				last_seen_at: new Date(now()).toISOString(),
				...(list[0] ? { as_of: list[0].occurred_at } : {}),
				...(notes.length ? { recent_notifications: notes } : {})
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
		// Only the shop's own tenant can push its data, exactly as Sync checks the device key's scope.
		const owner = ownerOfShop(shop_id);
		if (!owner) return platformError(404, 'not_found', 'shop not found');

		ensureDemo(shop_id);
		const list = orderBook.get(shop_id) ?? [];
		if (list.some((sale) => sale.order_id === order_id)) {
			return { status: 201, json: { ok: true, duplicate: true } };
		}

		const occurredAt = typeof input.occurred_at === 'string' && !Number.isNaN(Date.parse(input.occurred_at))
			? new Date(input.occurred_at).toISOString()
			: new Date(now()).toISOString();
		const rawLines = Array.isArray(input.lines) ? input.lines : [];
		const lines: OrderLineRecord[] = rawLines.flatMap((raw) => {
			if (typeof raw !== 'object' || raw === null) return [];
			const line = raw as Record<string, unknown>;
			const sku = typeof line.sku === 'string' ? line.sku : '';
			const name = typeof line.name === 'string' ? line.name : sku;
			const quantity = typeof line.quantity === 'number' && Number.isInteger(line.quantity) ? line.quantity : 0;
			const unit = typeof line.unit_price_minor === 'string' ? line.unit_price_minor : '';
			if (!sku || quantity <= 0 || !/^-?\d+$/.test(unit)) return [];
			return [{ sku, name, quantity, unit_price_minor: unit }];
		});
		const status = input.status === 'correction' || input.status === 'voided' ? input.status : 'settled';
		list.unshift({
			order_id,
			customer: typeof input.customer === 'string' && input.customer ? input.customer : 'Walk-in',
			status,
			currency,
			total_minor,
			occurred_at: occurredAt,
			payment_method: typeof input.payment_method === 'string' ? input.payment_method : '',
			lines
		});
		orderBook.set(shop_id, list);

		// A completed sale takes stock off the shelf, like a projected stock event would.
		if (status !== 'voided' && lines.length) {
			const rows = stockBook.get(shop_id) ?? [];
			for (const line of lines) {
				const row = rows.find((candidate) => candidate.sku === line.sku);
				if (!row) continue;
				const onHand = Math.max(0, Number(row.on_hand) - line.quantity);
				const reserved = Number(row.reserved);
				row.on_hand = String(onHand);
				row.available = String(Math.max(0, onHand - reserved));
				row.updated_at = occurredAt;
			}
			stockBook.set(shop_id, rows);
		}
		revision += 1;
		return { status: 201, json: { ok: true, order_id } };
	}

	/** The shop exists and belongs to the signed-in tenant? Null means yes. */
	function shopAccess(session: { tenantId: string } | undefined, shopId: string): MockResponse | null {
		if (!session) return iamError(401, 'unauthorized');
		const tenant = tenantOfShop(shopId);
		if (!tenant) return platformError(404, 'not_found', 'shop not found');
		if (tenant !== session.tenantId) return platformError(403, 'forbidden', 'forbidden');
		return null;
	}

	/** GET /v1/shops/{id}/catalog: what Platform keeps of the till's product list (catalog joined to its shelf). */
	function catalogFeed(shopId: string) {
		ensureDemo(shopId);
		const shelf = new Map((stockBook.get(shopId) ?? []).map((row) => [row.sku, row]));
		const items = (catalogBook.get(shopId) ?? []).map((row) => {
			const stock = shelf.get(row.sku);
			const available = Number(stock?.available ?? 0);
			const warnAt = Number(row.low_at ?? 0);
			const low = available <= warnAt;
			return {
				product_id: row.product ?? row.id,
				name: row.name,
				...(row.category ? { category: row.category } : {}),
				sku: row.sku,
				...(stock?.location ? { location: stock.location } : {}),
				...(row.variant ? { variant: row.variant } : {}),
				cost_minor: Number(row.cost_minor),
				price_minor: Number(row.price_minor),
				on_hand: Number(stock?.on_hand ?? 0),
				available,
				...(low ? { low: true, reorder_at: warnAt } : {})
			};
		});
		return { items, reported_at: new Date(now()).toISOString(), installation_id: `mock-${shopId.slice(-1)}` };
	}

	function staffList(shopId: string): MockResponse {
		ensureDemo(shopId);
		return { status: 200, json: { staff: staffBook.get(shopId) ?? [] } };
	}

	function staffResetPin(shopId: string, staffId: string): MockResponse {
		ensureDemo(shopId);
		const rows = staffBook.get(shopId) ?? [];
		const member = rows.find((row) => row.id === staffId);
		if (!member) return platformError(404, 'not_found', 'staff member not found');
		// The mock models a reset by clearing the stored PIN so the next sign-in asks for a new one.
		member.pin_set = false;
		revision += 1;
		return { status: 200, json: { ok: true, staff: member } };
	}

	function staffSetActive(shopId: string, staffId: string, active: boolean): MockResponse {
		ensureDemo(shopId);
		const rows = staffBook.get(shopId) ?? [];
		const member = rows.find((row) => row.id === staffId);
		if (!member) return platformError(404, 'not_found', 'staff member not found');
		member.active = active;
		revision += 1;
		return { status: 200, json: { ok: true, staff: member } };
	}

	function adjustStock(shopId: string, sku: string, body: Record<string, unknown>): MockResponse {
		ensureDemo(shopId);
		const rows = stockBook.get(shopId) ?? [];
		const row = rows.find((candidate) => candidate.sku === sku);
		if (!row) return platformError(404, 'not_found', 'stock item not found');
		const delta = typeof body.delta === 'number' && Number.isSafeInteger(body.delta) ? body.delta : null;
		const set = typeof body.set === 'number' && Number.isSafeInteger(body.set) ? body.set : null;
		if (delta === null && set === null) return platformError(400, 'invalid_request', 'delta or set is required');
		if (set !== null && set < 0) return platformError(400, 'invalid_request', 'set cannot be negative');
		const onHand = set !== null ? set : Number(row.on_hand) + delta!;
		if (onHand < 0) return platformError(409, 'conflict', 'stock cannot go below zero');
		const reserved = Number(row.reserved);
		row.on_hand = String(onHand);
		row.available = String(Math.max(0, onHand - reserved));
		row.updated_at = new Date(now()).toISOString();
		revision += 1;
		return { status: 200, json: { ok: true, item: row } };
	}

	function installationsOf(shopId: string): MockResponse {
		return { status: 200, json: { installations: installationsByShop.get(shopId) ?? [] } };
	}

	function revokeInstallation(tenantId: string, installationId: string): MockResponse {
		for (const [shopId, rows] of installationsByShop) {
			const row = rows.find((candidate) => candidate.installation_id === installationId);
			if (!row) continue;
			if (tenantOfShop(shopId) !== tenantId) return platformError(403, 'forbidden', 'forbidden');
			row.status = 'revocation_pending';
			revision += 1;
			return { status: 200, json: { ok: true, installation_id: installationId, status: row.status } };
		}
		return platformError(404, 'not_found', 'installation not found');
	}

	function bodyOf(raw: string | undefined): Record<string, unknown> {
		try {
			const parsed: unknown = JSON.parse(raw ?? '{}');
			return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
		} catch {
			return {};
		}
	}

	function handle(req: MockRequest): MockResponse {
		const method = req.method.toUpperCase();
		const session = liveSession(sessionIdFrom(req.cookie) ?? '');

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

		if (method === 'GET' && req.path === '/__mock/id') return { status: 200, json: { mock: 'iam' } };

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

		// step6: the shop page lists and revokes linked hosts (Platform's real routes).
		const installationsMatch = /^\/v1\/shops\/([^/]+)\/installations$/.exec(req.path);
		if (method === 'GET' && installationsMatch) {
			const shopId = decodeURIComponent(installationsMatch[1]);
			const denied = shopAccess(session, shopId);
			if (denied) return denied;
			return installationsOf(shopId);
		}
		const revokeMatch = /^\/v1\/installations\/([^/]+)\/revoke$/.exec(req.path);
		if (method === 'POST' && revokeMatch) {
			if (!session) return iamError(401, 'unauthorized');
			return revokeInstallation(session.tenantId, decodeURIComponent(revokeMatch[1]));
		}

		// step6: portal-shaped management routes. The local mock is their only implementation today;
		// the portal reports them as unavailable when a deployment does not carry them.
		const portalStaffMatch = /^\/pos\/v1\/portal\/shops\/([^/]+)\/staff$/.exec(req.path);
		if (portalStaffMatch) {
			const shopId = decodeURIComponent(portalStaffMatch[1]);
			const denied = shopAccess(session, shopId);
			if (denied) return denied;
			if (method === 'GET') return staffList(shopId);
			return platformError(405, 'method_not_allowed', 'method not allowed');
		}
		const portalStaffActionMatch = /^\/pos\/v1\/portal\/shops\/([^/]+)\/staff\/([^/]+)(\/pin-reset)?$/.exec(req.path);
		if (portalStaffActionMatch) {
			const shopId = decodeURIComponent(portalStaffActionMatch[1]);
			const staffId = decodeURIComponent(portalStaffActionMatch[2]);
			const denied = shopAccess(session, shopId);
			if (denied) return denied;
			if (method === 'POST' && portalStaffActionMatch[3] === '/pin-reset') return staffResetPin(shopId, staffId);
			if (method === 'PATCH' && !portalStaffActionMatch[3]) {
				const body = bodyOf(req.body);
				if (typeof body.active !== 'boolean') return platformError(400, 'invalid_request', 'active is required');
				return staffSetActive(shopId, staffId, body.active);
			}
			return platformError(405, 'method_not_allowed', 'method not allowed');
		}
		const portalStockMatch = /^\/pos\/v1\/portal\/shops\/([^/]+)\/inventory\/([^/]+)\/adjust$/.exec(req.path);
		if (method === 'POST' && portalStockMatch) {
			const shopId = decodeURIComponent(portalStockMatch[1]);
			const sku = decodeURIComponent(portalStockMatch[2]);
			const denied = shopAccess(session, shopId);
			if (denied) return denied;
			return adjustStock(shopId, sku, bodyOf(req.body));
		}
		if (method === 'POST' && req.path === '/__mock/stock/adjust') {
			const body = bodyOf(req.body);
			if (typeof body.shop_id !== 'string' || typeof body.sku !== 'string') {
				return platformError(400, 'invalid_request', 'shop_id and sku are required');
			}
			const denied = shopAccess(session, body.shop_id);
			if (denied) return denied;
			return adjustStock(body.shop_id, body.sku, body);
		}
		if (method === 'POST' && req.path === '/__mock/staff/reset-pin') {
			const body = bodyOf(req.body);
			if (typeof body.shop_id !== 'string' || typeof body.staff_id !== 'string') {
				return platformError(400, 'invalid_request', 'shop_id and staff_id are required');
			}
			const denied = shopAccess(session, body.shop_id);
			if (denied) return denied;
			return staffResetPin(body.shop_id, body.staff_id);
		}

		if (method === 'GET' && req.path === '/v1/sync/monitor/scope') {
			const shop = new URLSearchParams(req.query ?? '').get('shop') ?? '';
			const scope = monitorScope(req.cookie, shop);
			if (!scope) {
				return { status: 403, json: { ok: false, error: { code: 'permission_denied', message: 'shop monitoring access denied' } } };
			}
			return { status: 200, json: { ok: true, data: scope } };
		}

		const catalogMatch = /^\/v1\/shops\/([^/]+)\/catalog$/.exec(req.path);
		if (method === 'GET' && catalogMatch) {
			const denied = shopAccess(session, catalogMatch[1]);
			if (denied) return denied;
			return { status: 200, json: catalogFeed(catalogMatch[1]) };
		}

		const messaging = ownerMessaging.handle(req, session?.tenantId);
		if (messaging) return messaging;

		const tenantMatch = /^\/v1\/tenants\/([^/]+)$/.exec(req.path);
		if (method === 'GET' && tenantMatch) {
			if (!session) return iamError(401, 'unauthorized');
			const owner = OWNERS.find((o) => o.tenantId === tenantMatch[1]);
			if (!owner) return platformError(404, 'not_found', 'not found');
			if (owner.tenantId !== session.tenantId) return platformError(403, 'forbidden', 'forbidden');
			const mainShop = `${owner.tenantId.slice(0, 2)}000000-0000-4000-8000-000000000001`;
			ensureDemo(mainShop); // step6
			for (const shop of shopsByTenant.get(owner.tenantId) ?? []) ensureDemo(shop.id);
			return {
				status: 200,
				json: {
					tenant_id: owner.tenantId,
					display_name: businessName(owner),
					status: 'active',
					main_shop_id: mainShop,
					shops: [{ id: mainShop, name: mainShopName(owner), status: 'active', main: true }, ...(shopsByTenant.get(owner.tenantId) ?? [])]
				}
			};
		}

		return platformError(404, 'not_found', 'not found');
	}

	return { handle, reset, monitorScope, snapshotFor, totpStart, totpConfirm, whatsAppStatusOf, whatsAppUpdate, whatsAppPairingStatus, whatsAppStartPairing, whatsAppUnlink, enqueueMockMessage, messageQueueOf, advanceMockMessage };
}
