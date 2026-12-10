/**
 * Stand-in for Sync's live monitor socket, speaking what the portal's monitor client expects:
 * hello -> welcome, subscribe -> snapshot, then a new snapshot whenever sales change.
 * A session without access is closed with 1008.
 */
import type { Server } from 'node:http';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { MONITOR_PATH } from '../../src/lib/shop/monitor';
import type { createMockEdge } from './handler';

type MonitorSource = Pick<ReturnType<typeof createMockEdge>, 'monitorScope' | 'snapshotFor'>;

const POLICY_VIOLATION = 1008;

function frameType(raw: RawData): string | null {
	try {
		return (JSON.parse(raw.toString()) as { type?: string }).type ?? null;
	} catch {
		return null;
	}
}

export function attachMonitorSocket(server: Server, source: MonitorSource, refreshMs = 500) {
	const sockets = new WebSocketServer({ noServer: true });

	function serve(socket: WebSocket, cookie: string | undefined, shop: string) {
		let subscribed = false;
		let sentCursor = '';
		const send = (frame: object) => socket.send(JSON.stringify({ version: 1, ...frame }));

		const publish = () => {
			if (!source.monitorScope(cookie, shop)) return socket.close(POLICY_VIOLATION, 'access ended');
			if (!subscribed) return;
			const snapshot = source.snapshotFor(shop);
			if (snapshot.cursor === sentCursor) return;
			sentCursor = snapshot.cursor;
			send({ type: 'snapshot', ...snapshot });
		};

		socket.on('message', (raw) => {
			const type = frameType(raw);
			if (type === 'hello') send({ type: 'welcome' });
			if (type === 'subscribe') {
				subscribed = true;
				publish();
			}
		});
		const timer = setInterval(publish, refreshMs);
		socket.on('close', () => clearInterval(timer));
	}

	server.on('upgrade', (req, socket, head) => {
		const url = new URL(req.url ?? '/', 'http://mock');
		if (url.pathname !== MONITOR_PATH) {
			socket.destroy();
			return;
		}
		sockets.handleUpgrade(req, socket, head, (client) =>
			serve(client, req.headers.cookie, url.searchParams.get('shop') ?? '')
		);
	});
}
