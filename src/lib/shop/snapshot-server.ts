/**
 * Server-side one-shot read of Sync's monitor socket.
 *
 * The browser keeps its long-lived socket in monitor.ts. A server load or API
 * route occasionally needs a snapshot without waiting for the UI, so this opens
 * the same socket through the edge, sends hello + subscribe, keeps the first
 * snapshot and closes. The owner's IAM cookie is forwarded, so Sync's own
 * authorization (and Platform's monitor-access check) is still the authority.
 *
 * Never imports Svelte. Never retries: a page load should fail quickly and let
 * the caller show an honest "temporarily unavailable".
 */
import WebSocket from 'ws';
import {
	SUBPROTOCOL,
	helloFrame,
	monitorUrlForEdge,
	parseServerFrame,
	parseSnapshot,
	subscribeFrame,
	type MonitorScope,
	type MonitorSnapshot
} from './monitor';

export interface SnapshotReadOptions {
	/** Milliseconds to wait for the first snapshot before giving up. */
	timeoutMs?: number;
}

export async function readSnapshot(
	scope: MonitorScope,
	cookie: string,
	edge: string,
	options: SnapshotReadOptions = {}
): Promise<MonitorSnapshot | null> {
	const timeoutMs = options.timeoutMs ?? 5_000;
	const url = monitorUrlForEdge(edge, scope.shop);

	return new Promise((resolve) => {
		let settled = false;
		let socket: WebSocket | null = null;
		let timer: ReturnType<typeof setTimeout> | null = null;

		const finish = (snapshot: MonitorSnapshot | null) => {
			if (settled) return;
			settled = true;
			if (timer) clearTimeout(timer);
			const current = socket;
			socket = null;
			try {
				current?.close();
			} catch {
				// Already closed.
			}
			resolve(snapshot);
		};

		timer = setTimeout(() => finish(null), timeoutMs);

		try {
			socket = new WebSocket(url, [SUBPROTOCOL], {
				headers: { Cookie: cookie, Accept: 'application/json' }
			});
		} catch {
			finish(null);
			return;
		}

		socket.on('open', () => {
			try {
				socket?.send(JSON.stringify(helloFrame()));
			} catch {
				finish(null);
			}
		});

		socket.on('message', (raw) => {
			const frame = parseServerFrame(raw);
			if (!frame) return;
			if (frame.type === 'welcome' || frame.type === 'reset') {
				try {
					socket?.send(JSON.stringify(subscribeFrame(scope)));
				} catch {
					finish(null);
				}
				return;
			}
			if (frame.type === 'snapshot') {
				finish(parseSnapshot(frame.body));
			}
		});

		socket.on('error', () => finish(null));
		socket.on('close', () => finish(null));
	});
}
