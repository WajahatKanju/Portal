// @vitest-environment node
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { MONITOR_PATH, SUBPROTOCOL } from '../../src/lib/shop/monitor';
import { OWNERS, PASSWORD, TOTP_CODE, createMockEdge } from './handler';
import { attachMonitorSocket } from './monitor-socket';

const OWNER = OWNERS[1];
const SHOP = 'b2000000-0000-4000-8000-000000000001';

describe('mock monitor socket', () => {
	let edge: ReturnType<typeof createMockEdge>;
	let server: Server;
	let socket: WebSocket;

	beforeEach(async () => {
		edge = createMockEdge();
		server = createServer();
		attachMonitorSocket(server, edge, 20);
		await once(server.listen(0, '127.0.0.1'), 'listening');
	});

	afterEach(() => {
		socket.terminate();
		server.close();
	});

	const signIn = () =>
		edge.handle({
			method: 'POST',
			path: '/v1/sign-in',
			contentType: 'application/json',
			body: JSON.stringify({ tenant_id: OWNER.tenantId, phone: OWNER.phone, password: PASSWORD, totp_code: TOTP_CODE })
		}).headers!['Set-Cookie'].split(';')[0];

	const connect = (cookie: string) => {
		const { port } = server.address() as AddressInfo;
		return new WebSocket(`ws://127.0.0.1:${port}${MONITOR_PATH}?shop=${SHOP}`, [SUBPROTOCOL], { headers: { cookie } });
	};

	const reply = async (frame?: object) => {
		const next = once(socket, 'message');
		if (frame) socket.send(JSON.stringify(frame));
		const [data] = await next;
		return JSON.parse(String(data));
	};

	it('sends a snapshot on subscribe and another after a sale', async () => {
		socket = connect(signIn());
		await once(socket, 'open');

		expect((await reply({ version: 1, type: 'hello' })).type).toBe('welcome');
		const first = await reply({ version: 1, type: 'subscribe' });
		// The mock seeds demo orders and stock so the local UI has something to show.
		expect(first.body.recent_sales.length).toBeGreaterThan(0);
		expect(first.body.stock.length).toBeGreaterThan(0);
		const before = BigInt(first.body.sales_totals_minor.PKR ?? '0');

		const next = reply();
		edge.handle({
			method: 'POST',
			path: '/__mock/sale',
			body: JSON.stringify({ shop_id: SHOP, order_id: 'ORDER-1', currency: 'PKR', total_minor: '500' })
		});
		const after = await next;
		expect(BigInt(after.body.sales_totals_minor.PKR)).toBe(before + 500n);
		expect(after.body.recent_sales[0].order_id).toBe('ORDER-1');
	});

	it('closes a session without access with 1008', async () => {
		socket = connect('');
		const [code] = await once(socket, 'close');
		expect(code).toBe(1008);
	});
});
