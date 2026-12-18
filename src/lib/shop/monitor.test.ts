import { describe, expect, it } from 'vitest';
import {
	createMonitorClient, formatMinor, monitorUrl, parseSnapshot,
	type MonitorScope, type MonitorSnapshot, type MonitorState, type SocketLike
} from './monitor';

const SCOPE: MonitorScope = { tenant: 't-1', shop: 's-1', stream: 'monitor' };
const BODY = {
	status: 'live', stock: [],
	recent_sales: [{ order_id: 'o1', currency: 'PKR', total_minor: '1000' }],
	sales_totals_minor: { PKR: '1000' }
};

class FakeSocket implements SocketLike {
	onopen: SocketLike['onopen'] = null;
	onmessage: SocketLike['onmessage'] = null;
	onclose: SocketLike['onclose'] = null;
	onerror: SocketLike['onerror'] = null;
	url = '';
	protocols: string[] = [];
	sent: Array<Record<string, unknown>> = [];
	closed = false;
	send(data: string) { this.sent.push(JSON.parse(data)); }
	close() { this.closed = true; }
	receive(frame: Record<string, unknown>) { this.onmessage?.({ data: JSON.stringify({ version: 1, ...frame }) }); }
}

function harness(scope: MonitorScope = SCOPE, extra: { baseDelayMs?: number; maxDelayMs?: number } = {}) {
	const sockets: FakeSocket[] = [];
	const timers: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
	const snapshots: MonitorSnapshot[] = [];
	const states: MonitorState[] = [];
	let failConnect = false;
	const client = createMonitorClient({
		url: 'ws://x/v1/sync/monitor/ws?shop=s-1',
		scope,
		onSnapshot: (s) => snapshots.push(s),
		onState: (s) => states.push(s),
		connect: (url, protocols) => {
			if (failConnect) throw new Error('refused');
			const socket = new FakeSocket();
			socket.url = url;
			socket.protocols = protocols;
			sockets.push(socket);
			return socket;
		},
		setTimer: (fn, ms) => { const t = { fn, ms, cleared: false }; timers.push(t); return t; },
		clearTimer: (h) => { (h as { cleared: boolean }).cleared = true; },
		baseDelayMs: extra.baseDelayMs ?? 1000,
		maxDelayMs: extra.maxDelayMs ?? 20_000
	});
	return { client, sockets, timers, snapshots, states, failConnect: (v: boolean) => (failConnect = v) };
}
const snapshotFrame = (cursor = '1/live') => ({ type: 'snapshot', id: 'owner', scope: SCOPE, generation: 'g1', cursor, body: BODY });

describe('parseSnapshot', () => {
	it('maps the wire fields', () => {
		expect(parseSnapshot({
			status: 'catching-up',
			stock: [{ sku: 'TEA', location: 's-1', on_hand: '7', reserved: '0', available: '7' }],
			recent_sales: [{ order_id: 'o1', currency: 'PKR', total_minor: '550', occurred_at: '2026-12-10T10:00:00Z' }],
			sales_totals_minor: { PKR: '550' },
			last_seen_at: '2026-12-10T10:00:01Z',
			as_of: '2026-12-10T10:00:00Z'
		})).toEqual({
			status: 'catching-up',
			stock: [{ sku: 'TEA', location: 's-1', onHand: '7', reserved: '0', available: '7' }],
			recentSales: [{ orderId: 'o1', currency: 'PKR', totalMinor: '550', occurredAt: '2026-12-10T10:00:00Z' }],
			catalog: [],
			recentNotifications: [],
			expenses: [],
			treasury: null,
			totalsMinor: { PKR: '550' },
			lastSeenAt: '2026-12-10T10:00:01Z',
			asOf: '2026-12-10T10:00:00Z'
		});
	});
	it('rejects what is not an object', () => {
		for (const bad of [null, 'x', 4, [], undefined]) expect(parseSnapshot(bad)).toBeNull();
	});
	it('treats missing arrays as empty and an unknown status as last-synced', () => {
		expect(parseSnapshot({ status: 'weird' })).toEqual({
			status: 'last-synced', stock: [], recentSales: [], catalog: [], recentNotifications: [], expenses: [], treasury: null, totalsMinor: {}, lastSeenAt: null, asOf: null
		});
	});
	it('reads the optional variant, expense and treasury streams and drops bad rows', () => {
		const out = parseSnapshot({
			recent_sales: [{ order_id: 'o', currency: 'PKR', total_minor: '9', lines: [{ sku: 'tee-m', name: 'Tee M', quantity: 1, unit_price_minor: '9', product: 'Tee', variant: 'M' }] }],
			catalog: [{ id: 'tee-m', name: 'Tee M', sku: 'tee-m', product: 'Tee', variant: 'M' }],
			expenses: [
				{ id: 'e1', category: 'Rent', amount_minor: '500', currency: 'PKR', paid_at: '2026-12-01T09:00:00Z' },
				{ id: 'bad-amount', amount_minor: '1.5', currency: 'PKR', paid_at: '2026-12-01T09:00:00Z' },
				{ id: 'bad-date', amount_minor: '1', currency: 'PKR', paid_at: 'soon' }
			],
			treasury: {
				accounts: [{ id: 'cash', name: 'Cash', kind: 'cash', currency: 'PKR', balance_minor: '70' }, { id: 'x', currency: 'PKR', balance_minor: 'n/a' }],
				movements: [
					{ id: 'm1', account_id: 'cash', direction: 'in', amount_minor: '5', currency: 'PKR', occurred_at: '2026-12-01T09:00:00Z' },
					{ id: 'm2', account_id: 'cash', direction: 'sideways', amount_minor: '5', currency: 'PKR', occurred_at: '2026-12-01T09:00:00Z' }
				]
			}
		});
		expect(out?.recentSales[0].lines?.[0]).toMatchObject({ product: 'Tee', variant: 'M' });
		expect(out?.catalog[0]).toMatchObject({ product: 'Tee', variant: 'M' });
		expect(out?.expenses.map((e) => e.id)).toEqual(['e1']);
		expect(out?.treasury?.accounts.map((a) => a.id)).toEqual(['cash']);
		expect(out?.treasury?.movements.map((m) => m.id)).toEqual(['m1']);
	});
	it('drops malformed rows instead of guessing', () => {
		const out = parseSnapshot({
			recent_sales: [
				{ order_id: 'ok', currency: 'PKR', total_minor: '1' },
				{ order_id: 'no-currency', total_minor: '1' },
				{ order_id: 'float', currency: 'PKR', total_minor: '1.5' },
				'junk', null
			],
			stock: [{ sku: 'A' }, { sku: 'B', location: 'L' }],
			sales_totals_minor: { PKR: '5', USD: 7 }
		});
		expect(out?.recentSales.map((s) => s.orderId)).toEqual(['ok']);
		expect(out?.stock.map((s) => s.sku)).toEqual(['B']);
		expect(out?.totalsMinor).toEqual({ PKR: '5' });
	});
	it('maps recent_notifications and drops malformed rows', () => {
		const out = parseSnapshot({
			recent_notifications: [
				{ event_id: 'e1', order_id: 'ORD-1', kind: 'order_confirmation', status: 'queued', recipient_hint: '•••• 4567', dispatched_at: null, expires_at: '2026-12-10T10:00:00Z' },
				{ event_id: 'e2', order_id: 'ORD-2', kind: 'fulfilled', status: 'delivered', recipient_hint: '•••• 8901', dispatched_at: '2026-12-10T10:01:00Z', expires_at: '2026-12-10T10:00:00Z' },
				{ event_id: 'e3', order_id: 'ORD-3', kind: 'sent', status: 'sent' },
				'junk', null,
				{ order_id: 'ORD-4', kind: 'order_confirmation', status: 'queued' },
				{ event_id: 'e5', order_id: 'ORD-5', kind: 'order_confirmation' }
			]
		});
		expect(out?.recentNotifications.map((n) => ({ id: n.eventId, order: n.orderId, kind: n.kind, status: n.status, hint: n.recipientHint, dispatched: n.dispatchedAt, expires: n.expiresAt }))).toEqual([
			{ id: 'e1', order: 'ORD-1', kind: 'order_confirmation', status: 'queued', hint: '•••• 4567', dispatched: null, expires: '2026-12-10T10:00:00Z' },
			{ id: 'e2', order: 'ORD-2', kind: 'fulfilled', status: 'delivered', hint: '•••• 8901', dispatched: '2026-12-10T10:01:00Z', expires: '2026-12-10T10:00:00Z' },
			{ id: 'e3', order: 'ORD-3', kind: 'sent', status: 'sent', hint: '', dispatched: null, expires: null }
		]);
	});
	it('treats missing arrays as empty', () => {
		expect(parseSnapshot({ status: 'weird' })).toEqual({
			status: 'last-synced', stock: [], recentSales: [], catalog: [], recentNotifications: [], expenses: [], treasury: null, totalsMinor: {}, lastSeenAt: null, asOf: null
		});
	});
});

describe('createMonitorClient', () => {
	it('says hello, subscribes after welcome, acks each snapshot and delivers it', () => {
		const h = harness();
		h.client.start();
		const s = h.sockets[0];
		expect(s.protocols).toEqual(['pos.terminal.v1']);
		s.onopen?.({});
		expect(s.sent).toEqual([{ version: 1, type: 'hello', capabilities: ['monitor'] }]);
		s.receive({ type: 'welcome', capabilities: ['monitor'] });
		expect(s.sent[1]).toEqual({ version: 1, type: 'subscribe', id: 'owner', scope: SCOPE });
		s.receive(snapshotFrame());
		expect(h.snapshots).toHaveLength(1);
		expect(h.snapshots[0].recentSales[0].orderId).toBe('o1');
		expect(s.sent[2]).toEqual({ version: 1, type: 'ack', scope: SCOPE, generation: 'g1', cursor: '1/live' });
		expect(h.states).toEqual(['connecting', 'live']);
	});
	it('sends exactly the three scope fields Sync allows', () => {
		const h = harness({ ...SCOPE, extra: 'nope' } as MonitorScope);
		h.client.start();
		h.sockets[0].receive({ type: 'welcome', capabilities: [] });
		expect(Object.keys(h.sockets[0].sent[0].scope as object).sort()).toEqual(['shop', 'stream', 'tenant']);
	});
	it('subscribes again when Sync resets the subscription', () => {
		const h = harness();
		h.client.start();
		const s = h.sockets[0];
		s.receive({ type: 'reset', id: 'owner', scope: SCOPE, generation: 'g2', body: { reason: 'refresh_required' } });
		expect(s.sent.at(-1)).toMatchObject({ type: 'subscribe' });
	});
	it('ignores garbage frames and unreadable snapshots (and does not ack them)', () => {
		const h = harness();
		h.client.start();
		const s = h.sockets[0];
		s.onmessage?.({ data: 'not json' });
		s.onmessage?.({ data: 42 });
		s.receive({ type: 'snapshot', id: 'owner', scope: SCOPE, generation: 'g', cursor: '1', body: 'nope' });
		expect(h.snapshots).toHaveLength(0);
		expect(s.sent).toHaveLength(0);
	});
	it('reconnects with doubling, capped delays, and starts over after a snapshot', () => {
		const h = harness(SCOPE, { baseDelayMs: 1000, maxDelayMs: 3000 });
		h.client.start();
		const delays: number[] = [];
		for (let i = 0; i < 4; i++) {
			h.sockets[i].onclose?.({ code: 1006 });
			delays.push(h.timers.at(-1)!.ms);
			h.timers.at(-1)!.fn();
		}
		expect(delays).toEqual([1000, 2000, 3000, 3000]);
		h.sockets[4].receive(snapshotFrame());
		h.sockets[4].onclose?.({ code: 1006 });
		expect(h.timers.at(-1)!.ms).toBe(1000);
		expect(h.states).toContain('reconnecting');
	});
	it('does not retry when Sync ends the session with 1008', () => {
		const h = harness();
		h.client.start();
		h.sockets[0].onclose?.({ code: 1008 });
		expect(h.timers).toHaveLength(0);
		expect(h.states.at(-1)).toBe('denied');
	});
	it('retries when the connection cannot even be created', () => {
		const h = harness();
		h.failConnect(true);
		h.client.start();
		expect(h.timers).toHaveLength(1);
		expect(h.states.at(-1)).toBe('reconnecting');
	});
	it('stops cleanly: closes, cancels the timer, ignores late frames and closes', () => {
		const h = harness();
		h.client.start();
		const s = h.sockets[0];
		h.client.stop();
		expect(s.closed).toBe(true);
		s.receive(snapshotFrame());
		s.onclose?.({ code: 1006 });
		expect(h.snapshots).toHaveLength(0);
		expect(h.timers).toHaveLength(0);
		expect(h.states.at(-1)).toBe('stopped');

		const again = harness();
		again.client.start();
		again.sockets[0].onclose?.({ code: 1006 });
		again.client.stop();
		expect(again.timers[0].cleared).toBe(true);
	});
});

describe('helpers', () => {
	it('builds ws and wss URLs on the page origin', () => {
		expect(monitorUrl({ protocol: 'http:', host: 'localhost:5173' }, 's 1')).toBe('ws://localhost:5173/v1/sync/monitor/ws?shop=s%201');
		expect(monitorUrl({ protocol: 'https:', host: 'portal.example.com' }, 's1')).toBe('wss://portal.example.com/v1/sync/monitor/ws?shop=s1');
	});
	it('formats minor units', () => {
		expect(formatMinor('PKR', '125000')).toMatch(/1,250\.00/);
		expect(formatMinor('PKR', 'abc')).toBe('PKR abc');
	});
});
