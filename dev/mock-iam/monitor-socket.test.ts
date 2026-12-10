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
		expect((await reply({ version: 1, type: 'subscribe' })).body.recent_sales).toEqual([]);

		const next = reply();
		edge.handle({
			method: 'POST',
			path: '/__mock/sale',
			body: JSON.stringify({ shop_id: SHOP, order_id: 'ORDER-1', currency: 'PKR', total_minor: '500' })
		});
		expect((await next).body.sales_totals_minor).toEqual({ PKR: '500' });
	});

	it('closes a session without access with 1008', async () => {
		socket = connect('');
		const [code] = await once(socket, 'close');
		expect(code).toBe(1008);
	});
});
