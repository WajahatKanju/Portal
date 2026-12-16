/**
 * In-memory stand-in for server/sync's storefront routes.
 *
 * Mirrors infrastructure/transport/https/storefront.go: same paths, status
 * codes and { ok, data | error } envelope. handler.test.ts is the contract
 * check, so update both when the Go handler changes.
 *
 * Lives outside src/ on purpose: it can never end up in the portal bundle.
 */
import { randomUUID } from 'node:crypto';
import { normalizeHost, previewSlug, validateDraft } from '../../src/lib/shop/domain';

export const SEED_SHOP_ID = '00000000-0000-4000-8000-0000000000aa';
const PLATFORM_DOMAIN = 'portal.test';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Shop {
	id: string;
	name: string;
	address: string;
	subdomain: string | null;
	url: string;
	linked: boolean;
}
export interface MockRequest { method: string; path: string; contentType?: string; body?: string }
export interface MockResponse { status: number; json: unknown }

const ok = (status: number, data: unknown): MockResponse => ({ status, json: { ok: true, data } });
const fail = (status: number, code: string, message: string): MockResponse => ({
	status,
	json: { ok: false, error: { code, message } }
});

export function createMock() {
	const shops = new Map<string, Shop>();
	let healthy = true;

	function create(raw: string): MockResponse {
		let input: Record<string, unknown>;
		try {
			const parsed: unknown = JSON.parse(raw);
			if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object');
			input = parsed as Record<string, unknown>;
		} catch {
			return fail(400, 'invalid_argument', 'invalid JSON');
		}
		const domainType = input.domain_type;
		if (domainType !== 'subdomain' && domainType !== 'custom') {
			return fail(400, 'invalid_argument', 'domain_type must be subdomain or custom');
		}
		const name = typeof input.name === 'string' ? input.name : '';
		const domain = typeof input.domain === 'string' ? input.domain : '';
		const errors = validateDraft({ name, domainType, customDomain: domain });
		const message = errors.name ?? errors.customDomain;
		if (message) return fail(400, 'invalid_argument', message);

		const subdomain = domainType === 'subdomain' ? previewSlug(name) : null;
		const address = subdomain ? `${subdomain}.${PLATFORM_DOMAIN}` : normalizeHost(domain);
		if ([...shops.values()].some((s) => s.address === address)) {
			return fail(409, 'already_exists', 'that address is already taken');
		}
		const shop: Shop = { id: randomUUID(), name: name.trim(), address, subdomain, url: `https://${address}`, linked: false };
		shops.set(shop.id, shop);
		return ok(201, { shop_id: shop.id, subdomain, status: 'pending_dns', storefront_url: shop.url });
	}

	function status(rawId: string): MockResponse {
		let id = rawId;
		try { id = decodeURIComponent(rawId); } catch { /* keep raw */ }
		const shop = UUID.test(id) ? shops.get(id.toLowerCase()) : undefined;
		return shop
			? ok(200, { shop_id: shop.id, storefront_url: shop.url, linked: shop.linked })
			: fail(404, 'not_found', 'shop not found');
	}

	/** Test-only switches. The real server has none of these. */
	function control(action: string, raw = ''): MockResponse {
		let body: Record<string, unknown> = {};
		try { body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}; } catch { return fail(400, 'invalid_argument', 'invalid JSON'); }

		switch (action) {
			case 'reset':
				shops.clear();
				healthy = true;
				return ok(200, { reset: true });
			case 'health':
				healthy = body.up !== false;
				return ok(200, { up: healthy });
			case 'link': {
				const linked = body.linked !== false;
				const targets = typeof body.shop_id === 'string' ? [shops.get(body.shop_id)] : [...shops.values()];
				for (const shop of targets) if (shop) shop.linked = linked;
				return ok(200, { linked });
			}
			case 'seed': {
				let shop = shops.get(SEED_SHOP_ID);
				if (!shop) {
					shop = { id: SEED_SHOP_ID, name: 'Test Shop', address: `test-shop.${PLATFORM_DOMAIN}`, subdomain: 'test-shop', url: `https://test-shop.${PLATFORM_DOMAIN}`, linked: false };
					shops.set(shop.id, shop);
				}
				return ok(200, { shop_id: shop.id, name: shop.name, storefront_url: shop.url, linked: shop.linked });
			}
			default:
				return fail(404, 'not_found', 'no such control action');
		}
	}

	function handle(req: MockRequest): MockResponse {
		const { method, path } = req;
		// Lets `npm run dev` tell this mock apart from a real Sync that happens to own the port.
		if (method === 'GET' && path === '/__mock/id') return ok(200, { mock: 'sync' });
		if (method === 'GET' && path === '/healthz') {
			return healthy ? ok(200, { status: 'ok' }) : fail(503, 'unavailable', 'sync server is down');
		}
		if (method === 'POST' && path === '/v1/shops') {
			if (!(req.contentType ?? '').startsWith('application/json')) {
				return fail(415, 'invalid_argument', 'Content-Type must be application/json');
			}
			return create(req.body ?? '');
		}
		const match = /^\/v1\/shops\/([^/]+)$/.exec(path);
		if (method === 'GET' && match) return status(match[1]);
		if (method === 'POST' && path.startsWith('/__mock/')) return control(path.slice('/__mock/'.length), req.body);
		return fail(404, 'not_found', 'no such route');
	}

	return { handle };
}
