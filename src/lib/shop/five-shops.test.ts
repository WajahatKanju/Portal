// @vitest-environment node
// Five shops read through the real portal code, over real HTTP and WebSocket. Only the edge is fake.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WebSocketServer } from 'ws';
import { GET as getOrders } from '../../routes/api/shops/[id]/orders/+server';
import { shopDataFor } from './server-access';
import { eventFor, ownerOf, TENANT_A, TENANT_B } from './testing/access-fixtures';
import { loadShopView } from './view-load';

const edge = vi.hoisted(() => ({ url: '' }));
vi.mock('../iam/runtime', () => ({ getEdgeUrl: () => edge.url }));

const id = (n: number) => `a1000000-0000-4000-8000-00000000000${n}`;
const NORMAL = id(1), EMPTY = id(2), OFFLINE = id(3), LARGE = id(4), OTHER = id(5);

const item = (sku: string, _name: string, available: string) => ({
	sku, location: 'floor', on_hand: available, reserved: '0', available
});
const sale = (orderId: string, total: string, minute: number, _extra: object = {}) => ({
	order_id: orderId, currency: 'PKR', total_minor: total,
	occurred_at: new Date(Date.UTC(2026, 11, 12, 9, minute)).toISOString()
});
const feed = (stock: object[], sales: object[], over: object = {}) => ({
	status: 'live', stock, recent_sales: sales,
	as_of: '2026-12-12T10:00:00Z', last_seen_at: '2026-12-12T09:59:00Z', ...over
});
const seq = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(3, '0'));

const SHOPS: Record<string, { tenant: string; body: object }> = {
	[NORMAL]: { tenant: TENANT_A, body: feed(
		[item('N-TEE', 'Tee', '40'), item('N-CAP', 'Cap', '2')],
		[
			sale('N-1', '145000', 1, { payment_method: 'cash', lines: [{ sku: 'N-TEE', name: 'Tee', quantity: 2, unit_price_minor: '72500' }] }),
			sale('N-2', '5000', 2)
		]) },
	[EMPTY]: { tenant: TENANT_A, body: feed([], [], { status: 'last-synced', as_of: undefined, last_seen_at: undefined }) },
	[OFFLINE]: { tenant: TENANT_A, body: feed(
		[item('F-OIL', 'Oil', '9')], [sale('F-1', '900', 0)],
		{ status: 'last-synced', as_of: '2026-12-09T18:00:00Z', last_seen_at: '2026-12-09T18:00:05Z' }) },
	[LARGE]: { tenant: TENANT_A, body: feed(
		seq(250).map((n) => item(`L-${n}`, `Item ${n}`, '10')),
		seq(50).map((n) => sale(`L-${n}`, '1000', Number(n)))) },
	[OTHER]: { tenant: TENANT_B, body: feed([item('B-SECRET', 'Secret', '1')], [sale('B-1', '777', 0)]) }
};

const tenantOf = (req: IncomingMessage) => (req.headers.cookie === 'session=A' ? TENANT_A : TENANT_B);
const reply = (res: ServerResponse, status: number, body: unknown) =>
	res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));

let server: Server;
let sockets: WebSocketServer;

beforeAll(async () => {
	server = createServer((req, res) => {
		const url = new URL(req.url ?? '/', 'http://edge');
		const tenant = tenantOf(req);
		if (url.pathname === `/v1/tenants/${tenant}`) {
			const shops = Object.entries(SHOPS)
				.filter(([, s]) => s.tenant === tenant)
				.map(([shop]) => ({ id: shop, name: shop, status: 'active', main: shop === NORMAL }));
			return reply(res, 200, { tenant_id: tenant, display_name: 'Business', shops });
		}
		const shop = url.searchParams.get('shop') ?? '';
		if (url.pathname === '/v1/sync/monitor/scope' && SHOPS[shop]?.tenant === tenant) {
			return reply(res, 200, { ok: true, data: { tenant, shop, stream: 'monitor' } });
		}
		return reply(res, 403, {});
	});
	sockets = new WebSocketServer({ server });
	sockets.on('connection', (socket, req) => {
		const shop = new URL(req.url ?? '/', 'http://edge').searchParams.get('shop') ?? '';
		if (SHOPS[shop]?.tenant !== tenantOf(req)) return socket.close(1008);
		socket.on('message', (raw) => {
			const frame = JSON.parse(String(raw)) as { type: string };
			if (frame.type === 'hello') socket.send(JSON.stringify({ version: 1, type: 'welcome' }));
			if (frame.type === 'subscribe') {
				socket.send(JSON.stringify({ version: 1, type: 'snapshot', body: SHOPS[shop].body }));
			}
		});
	});
	await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
	edge.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
	for (const client of sockets.clients) client.terminate();
	sockets.close();
	server.closeAllConnections();
	await new Promise((done) => server.close(done));
});

const asA = () => eventFor(ownerOf(TENANT_A, 'mfa'), 'session=A');
const asB = () => eventFor(ownerOf(TENANT_B, 'mfa'), 'session=B');
const open = async (shop: string) => {
	const view = await loadShopView(asA(), shop);
	expect(view.failure).toBeNull();
	return view.feed!;
};

describe('owner reads five test shops', () => {
	it('normal shop: stock, orders, lines and totals are exact', async () => {
		const data = await open(NORMAL);
		expect(data.inventory.map((i) => [i.sku, i.available, i.lowStock])).toEqual([
			['N-CAP', '2', true],
			['N-TEE', '40', false]
		]);
		expect(data.orders.map((o) => o.orderId)).toEqual(['N-2', 'N-1']);
		expect(data.orders[1]).toMatchObject({ orderId: 'N-1', paymentMethod: '', lines: [] });
		expect(data.summary).toMatchObject([{ currency: 'PKR', totalMinor: '150000', orderCount: 2 }]);
	});

	it('empty shop: reads cleanly with nothing in it', async () => {
		expect(await open(EMPTY)).toMatchObject({ inventory: [], orders: [], summary: [] });
	});

	it('offline shop: old data is labelled as old', async () => {
		const data = await open(OFFLINE);
		expect(data).toMatchObject({ status: 'last-synced', asOf: '2026-12-09T18:00:00Z', lastSeenAt: '2026-12-09T18:00:05Z' });
		expect(data.inventory).toHaveLength(1);
	});

	it('large shop: reads the most Sync returns', async () => {
		const data = await open(LARGE);
		expect(data.inventory).toHaveLength(250);
		expect(data.orders).toHaveLength(50);
		expect(data.orders[0].orderId).toBe('L-050');
		const res = await getOrders({ ...asA(), params: { id: LARGE }, url: new URL('http://portal.test/?limit=10') } as never);
		const body = (await res.json()) as { orders: unknown[]; total: number };
		expect([body.orders.length, body.total]).toEqual([10, 50]);
	});

	it("another business's shop: owner A is refused, its owner is not", async () => {
		await expect(loadShopView(asA(), OTHER)).rejects.toMatchObject({ status: 404 });
		expect(await shopDataFor(asA(), OTHER)).toMatchObject({ ok: false, status: 403 });
		expect(await shopDataFor(asB(), OTHER)).toMatchObject({ ok: true });
	});
});
