/**
 * Live shop monitor: typed client for server/sync's monitor socket
 * (/v1/sync/monitor/ws, subprotocol pos.terminal.v1). Mirrors Sync's own monitor.js.
 * Every frame is { version: 1, type, ... } with EXACTLY the fields the route allows.
 * Sync closes with 1008 when the session or MFA ended; that is final, so we do not retry it.
 */
export const SUBPROTOCOL = 'pos.terminal.v1';
export const MONITOR_PATH = '/v1/sync/monitor/ws';

export interface MonitorScope { tenant: string; shop: string; stream: string }
export interface MonitorSale {
	orderId: string;
	currency: string;
	/** Integer minor units as a string (can exceed Number's safe range). */
	totalMinor: string;
	/** Only set if Sync sends occurred_at; not part of the confirmed contract. */
	occurredAt: string | null;
}
export interface MonitorStockItem { sku: string; location: string; onHand: string; reserved: string; available: string }
export type MonitorStatus = 'live' | 'catching-up' | 'last-synced';
export interface MonitorNotification {
	eventId: string;
	orderId: string;
	kind: string;
	status: string;
	/** Masked recipient (last 4 digits only). Sync omits the message text. */
	recipientHint: string;
	dispatchedAt: string | null;
	expiresAt: string | null;
}
export interface MonitorSnapshot {
	status: MonitorStatus;
	stock: MonitorStockItem[];
	recentSales: MonitorSale[];
	recentNotifications: MonitorNotification[];
	totalsMinor: Record<string, string>;
	lastSeenAt: string | null;
	asOf: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/** Null when the body is not an object; malformed rows are dropped, never guessed. */
export function parseSnapshot(body: unknown): MonitorSnapshot | null {
	if (!isRecord(body)) return null;
	const status: MonitorStatus = body.status === 'live' || body.status === 'catching-up' ? body.status : 'last-synced';

	const recentSales = (Array.isArray(body.recent_sales) ? body.recent_sales : []).flatMap<MonitorSale>((raw) => {
		if (!isRecord(raw)) return [];
		const orderId = str(raw.order_id);
		const currency = str(raw.currency);
		const total = str(raw.total_minor);
		if (!orderId || !currency || total === null || !/^-?\d+$/.test(total)) return [];
		return [{ orderId, currency, totalMinor: total, occurredAt: str(raw.occurred_at) }];
	});

	const stock = (Array.isArray(body.stock) ? body.stock : []).flatMap<MonitorStockItem>((raw) => {
		if (!isRecord(raw)) return [];
		const sku = str(raw.sku);
		const location = str(raw.location);
		if (!sku || !location) return [];
		return [{ sku, location, onHand: str(raw.on_hand) ?? '0', reserved: str(raw.reserved) ?? '0', available: str(raw.available) ?? '0' }];
	});

	const totalsMinor: Record<string, string> = {};
	if (isRecord(body.sales_totals_minor)) {
		for (const [currency, total] of Object.entries(body.sales_totals_minor)) {
			if (typeof total === 'string') totalsMinor[currency] = total;
		}
	}
	const recentNotifications = (Array.isArray(body.recent_notifications) ? body.recent_notifications : []).flatMap<MonitorNotification>((raw) => {
		if (!isRecord(raw)) return [];
		const eventId = str(raw.event_id);
		const orderId = str(raw.order_id);
		const kind = str(raw.kind);
		const status = str(raw.status);
		if (!eventId || !orderId || !kind || !status) return [];
		return [{
			eventId,
			orderId,
			kind,
			status,
			recipientHint: str(raw.recipient_hint) ?? '',
			dispatchedAt: str(raw.dispatched_at),
			expiresAt: str(raw.expires_at)
		}];
	});
	return { status, stock, recentSales, recentNotifications, totalsMinor, lastSeenAt: str(body.last_seen_at), asOf: str(body.as_of) };
}

const scopeOf = (s: MonitorScope): MonitorScope => ({ tenant: s.tenant, shop: s.shop, stream: s.stream });
export const helloFrame = () => ({ version: 1, type: 'hello', capabilities: ['monitor'] });
export const subscribeFrame = (scope: MonitorScope) => ({ version: 1, type: 'subscribe', id: 'owner', scope: scopeOf(scope) });
export const ackFrame = (scope: MonitorScope, generation: string, cursor: string) => ({
	version: 1, type: 'ack', scope: scopeOf(scope), generation, cursor
});

interface ServerFrame { type: string; generation: string | null; cursor: string | null; body: unknown }
function parseFrame(data: unknown): ServerFrame | null {
	if (typeof data !== 'string') return null;
	let value: unknown;
	try { value = JSON.parse(data); } catch { return null; }
	if (!isRecord(value) || typeof value.type !== 'string') return null;
	return { type: value.type, generation: str(value.generation), cursor: str(value.cursor), body: value.body };
}

export type MonitorState = 'connecting' | 'live' | 'reconnecting' | 'denied' | 'stopped';

/** The slice of WebSocket the client uses, so tests can drive a fake. */
export interface SocketLike {
	onopen: ((event: unknown) => void) | null;
	onmessage: ((event: { data: unknown }) => void) | null;
	onclose: ((event: { code?: number }) => void) | null;
	onerror: ((event: unknown) => void) | null;
	send(data: string): void;
	close(): void;
}

export interface MonitorClientOptions {
	url: string;
	scope: MonitorScope;
	onSnapshot(snapshot: MonitorSnapshot): void;
	onState?(state: MonitorState): void;
	connect?: (url: string, protocols: string[]) => SocketLike;
	setTimer?: (fn: () => void, ms: number) => unknown;
	clearTimer?: (handle: unknown) => void;
	baseDelayMs?: number;
	maxDelayMs?: number;
}

export function createMonitorClient(options: MonitorClientOptions) {
	const connect = options.connect ?? ((url: string, protocols: string[]) => new WebSocket(url, protocols) as unknown as SocketLike);
	const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
	const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
	const base = options.baseDelayMs ?? 1000;
	const max = options.maxDelayMs ?? 20_000;
	const scope = scopeOf(options.scope);

	let socket: SocketLike | null = null;
	let timer: unknown = null;
	let attempt = 0;
	let stopped = true;
	let state: MonitorState = 'stopped';

	const setState = (next: MonitorState) => {
		if (next === state) return;
		state = next;
		options.onState?.(next);
	};
	const send = (s: SocketLike, frame: unknown) => {
		try { s.send(JSON.stringify(frame)); } catch { /* closing; onclose decides */ }
	};

	function scheduleRetry() {
		if (stopped) return;
		setState('reconnecting');
		const delay = Math.min(base * 2 ** attempt, max);
		attempt += 1;
		timer = setTimer(open, delay);
	}

	function open() {
		timer = null;
		let s: SocketLike;
		try { s = connect(options.url, [SUBPROTOCOL]); } catch { scheduleRetry(); return; }
		socket = s;
		s.onopen = () => send(s, helloFrame());
		s.onmessage = (event) => {
			if (s !== socket) return;
			const frame = parseFrame(event.data);
			if (!frame) return;
			if (frame.type === 'welcome' || frame.type === 'reset') {
				send(s, subscribeFrame(scope));
			} else if (frame.type === 'snapshot') {
				const snapshot = parseSnapshot(frame.body);
				if (!snapshot) return;
				attempt = 0;
				setState('live');
				options.onSnapshot(snapshot);
				if (frame.generation && frame.cursor) send(s, ackFrame(scope, frame.generation, frame.cursor));
			}
		};
		s.onclose = (event) => {
			if (s !== socket) return;
			socket = null;
			if (stopped) return;
			if (event.code === 1008) { setState('denied'); return; }
			scheduleRetry();
		};
		s.onerror = () => { /* onclose follows */ };
	}

	return {
		start() {
			if (!stopped) return;
			stopped = false;
			attempt = 0;
			setState('connecting');
			open();
		},
		stop() {
			stopped = true;
			if (timer !== null) clearTimer(timer);
			timer = null;
			const s = socket;
			socket = null;
			try { s?.close(); } catch { /* already closed */ }
			setState('stopped');
		}
	};
}

/** ws:// or wss:// on the page's own origin, which is where the edge serves Sync. */
export function monitorUrl(loc: { protocol: string; host: string }, shop: string): string {
	const scheme = loc.protocol === 'https:' ? 'wss:' : 'ws:';
	return `${scheme}//${loc.host}${MONITOR_PATH}?shop=${encodeURIComponent(shop)}`;
}

/** Minor units to display money. Always 2 decimals: the POS stores paisa/cents, whatever ICU says about the currency. */
export function formatMinor(currency: string, minor: string): string {
	const n = Number(minor);
	if (!Number.isFinite(n)) return `${currency} ${minor}`;
	try {
		return new Intl.NumberFormat('en', {
			style: 'currency',
			currency,
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		}).format(n / 100);
	} catch {
		return `${currency} ${(n / 100).toFixed(2)}`;
	}
}
