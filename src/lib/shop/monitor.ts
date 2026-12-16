/**
 * Live shop monitor: typed client for server/sync's monitor socket
 * (/v1/sync/monitor/ws, subprotocol pos.terminal.v1). Mirrors Sync's own monitor.js.
 * Every frame is { version: 1, type, ... } with EXACTLY the fields the route allows.
 * Sync closes with 1008 when the session or MFA ended; that is final, so we do not retry it.
 */
export const SUBPROTOCOL = 'pos.terminal.v1';
export const MONITOR_PATH = '/v1/sync/monitor/ws';

export interface MonitorScope { tenant: string; shop: string; stream: string }
/** One item snapshot on a sale, when the sender includes it. */
export interface MonitorLine {
	sku: string;
	name: string;
	quantity: number;
	unitPriceMinor: string;
	/** Optional: the variant of a product ("Large", "5 kg"), and the product it belongs to. */
	variant?: string;
	product?: string;
}
export interface MonitorExpense {
	id: string;
	category: string;
	amountMinor: string;
	currency: string;
	paidAt: string;
	note: string;
	method: string;
}
export interface MonitorAccount {
	id: string;
	name: string;
	kind: string;
	currency: string;
	balanceMinor: string;
}
export interface MonitorMovement {
	id: string;
	accountId: string;
	/** 'in' or 'out' */
	direction: 'in' | 'out';
	amountMinor: string;
	currency: string;
	occurredAt: string;
	note: string;
}
export interface MonitorTreasury {
	accounts: MonitorAccount[];
	movements: MonitorMovement[];
}
export interface MonitorSale {
	orderId: string;
	currency: string;
	/** Integer minor units as a string (can exceed Number's safe range). */
	totalMinor: string;
	/** Only set if Sync sends occurred_at; not part of the confirmed contract. */
	occurredAt: string | null;
	/**
	 * Optional presentation fields. Sync's confirmed sale contract carries only
	 * order_id, currency and total_minor; a richer producer (or the local mock)
	 * may add these and the portal will show them. Never required.
	 */
	status?: string;
	customer?: string;
	paymentMethod?: string;
	lines?: MonitorLine[];
	/** Optional: which counter (till) rang it up and who was on it. */
	terminalId?: string;
	terminalName?: string;
	cashier?: string;
}
export interface MonitorStockItem {
	sku: string;
	location: string;
	onHand: string;
	reserved: string;
	available: string;
	/** Optional presentation fields, same rule as MonitorSale. */
	name?: string;
	updatedAt?: string;
}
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
export interface MonitorCatalogItem {
	id: string;
	name: string;
	sku: string;
	priceMinor: string;
	costMinor: string;
	category: string;
	picture: string;
	unit: string;
	lowAt: string;
	updatedAt: string;
	/** Optional: the product this SKU is a variant of, and the variant's label. */
	product?: string;
	variant?: string;
}
export interface MonitorSnapshot {
	status: MonitorStatus;
	stock: MonitorStockItem[];
	recentSales: MonitorSale[];
	catalog: MonitorCatalogItem[];
	recentNotifications: MonitorNotification[];
	/** Optional streams: empty when the shop's POS does not report them. */
	expenses: MonitorExpense[];
	treasury: MonitorTreasury | null;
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
		const sale: MonitorSale = { orderId, currency, totalMinor: total, occurredAt: str(raw.occurred_at) };
		// Optional presentation fields: keep the object unchanged when absent.
		const status = str(raw.status);
		const customer = str(raw.customer);
		const paymentMethod = str(raw.payment_method);
		if (status) sale.status = status;
		if (customer) sale.customer = customer;
		if (paymentMethod) sale.paymentMethod = paymentMethod;
		const terminalId = str(raw.terminal_id);
		const terminalName = str(raw.terminal_name);
		const cashier = str(raw.cashier);
		if (terminalId) sale.terminalId = terminalId;
		if (terminalName) sale.terminalName = terminalName;
		if (cashier) sale.cashier = cashier;
		if (Array.isArray(raw.lines)) {
			const lines = raw.lines.flatMap<MonitorLine>((line) => {
				if (!isRecord(line)) return [];
				const sku = str(line.sku);
				const name = str(line.name) ?? '';
				const quantity = typeof line.quantity === 'number' && Number.isInteger(line.quantity) ? line.quantity : null;
				const unitPriceMinor = str(line.unit_price_minor);
				if (!sku || quantity === null || unitPriceMinor === null || !/^-?\d+$/.test(unitPriceMinor)) return [];
				const out: MonitorLine = { sku, name, quantity, unitPriceMinor };
				const variant = str(line.variant);
				const product = str(line.product);
				if (variant) out.variant = variant;
				if (product) out.product = product;
				return [out];
			});
			if (lines.length) sale.lines = lines;
		}
		return [sale];
	});

	const stock = (Array.isArray(body.stock) ? body.stock : []).flatMap<MonitorStockItem>((raw) => {
		if (!isRecord(raw)) return [];
		const sku = str(raw.sku);
		const location = str(raw.location);
		if (!sku || !location) return [];
		const item: MonitorStockItem = {
			sku,
			location,
			onHand: str(raw.on_hand) ?? '0',
			reserved: str(raw.reserved) ?? '0',
			available: str(raw.available) ?? '0'
		};
		const name = str(raw.name);
		const updatedAt = str(raw.updated_at);
		if (name) item.name = name;
		if (updatedAt) item.updatedAt = updatedAt;
		return [item];
	});

	const catalog = (Array.isArray(body.catalog) ? body.catalog : []).flatMap<MonitorCatalogItem>((raw) => {
		if (!isRecord(raw)) return [];
		const id = str(raw.id);
		const name = str(raw.name);
		const sku = str(raw.sku);
		if (!id || !name || !sku) return [];
		const item: MonitorCatalogItem = {
			id,
			name,
			sku,
			priceMinor: str(raw.price_minor) ?? '0',
			costMinor: str(raw.cost_minor) ?? '0',
			category: str(raw.category) ?? '',
			picture: str(raw.picture) ?? '',
			unit: str(raw.unit) ?? '',
			lowAt: str(raw.low_at) ?? '5',
			updatedAt: str(raw.updated_at) ?? ''
		};
		const product = str(raw.product);
		const variant = str(raw.variant);
		if (product) item.product = product;
		if (variant) item.variant = variant;
		return [item];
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
	const isMinor = (v: unknown): v is string => typeof v === 'string' && /^-?\d+$/.test(v);
	const expenses = (Array.isArray(body.expenses) ? body.expenses : []).flatMap<MonitorExpense>((raw) => {
		if (!isRecord(raw)) return [];
		const id = str(raw.id);
		const paidAt = str(raw.paid_at);
		const currency = str(raw.currency);
		if (!id || !paidAt || !currency || !isMinor(raw.amount_minor) || Number.isNaN(Date.parse(paidAt))) return [];
		return [{ id, category: str(raw.category) || 'Other', amountMinor: raw.amount_minor, currency, paidAt, note: str(raw.note) ?? '', method: str(raw.method) ?? '' }];
	});
	let treasury: MonitorTreasury | null = null;
	if (isRecord(body.treasury)) {
		const accounts = (Array.isArray(body.treasury.accounts) ? body.treasury.accounts : []).flatMap<MonitorAccount>((raw) => {
			if (!isRecord(raw)) return [];
			const id = str(raw.id);
			const currency = str(raw.currency);
			if (!id || !currency || !isMinor(raw.balance_minor)) return [];
			return [{ id, name: str(raw.name) || id, kind: str(raw.kind) ?? '', currency, balanceMinor: raw.balance_minor }];
		});
		const movements = (Array.isArray(body.treasury.movements) ? body.treasury.movements : []).flatMap<MonitorMovement>((raw) => {
			if (!isRecord(raw)) return [];
			const id = str(raw.id);
			const at = str(raw.occurred_at);
			const currency = str(raw.currency);
			if (!id || !at || !currency || !isMinor(raw.amount_minor) || Number.isNaN(Date.parse(at))) return [];
			if (raw.direction !== 'in' && raw.direction !== 'out') return [];
			return [{ id, accountId: str(raw.account_id) ?? '', direction: raw.direction, amountMinor: raw.amount_minor, currency, occurredAt: at, note: str(raw.note) ?? '' }];
		});
		treasury = { accounts, movements };
	}
	return { status, stock, recentSales, catalog, recentNotifications, expenses, treasury, totalsMinor, lastSeenAt: str(body.last_seen_at), asOf: str(body.as_of) };
}

const scopeOf = (s: MonitorScope): MonitorScope => ({ tenant: s.tenant, shop: s.shop, stream: s.stream });
export const helloFrame = () => ({ version: 1, type: 'hello', capabilities: ['monitor'] });
export const subscribeFrame = (scope: MonitorScope) => ({ version: 1, type: 'subscribe', id: 'owner', scope: scopeOf(scope) });
export const ackFrame = (scope: MonitorScope, generation: string, cursor: string) => ({
	version: 1, type: 'ack', scope: scopeOf(scope), generation, cursor
});

export interface ServerFrame { type: string; generation: string | null; cursor: string | null; body: unknown }

/** Parses one wire frame. Accepts a Buffer too, which is what the server-side socket delivers. */
export function parseServerFrame(data: unknown): ServerFrame | null {
	let text: string;
	if (typeof data === 'string') text = data;
	else if (data instanceof Uint8Array) text = new TextDecoder().decode(data);
	else return null;
	let value: unknown;
	try { value = JSON.parse(text); } catch { return null; }
	if (!isRecord(value) || typeof value.type !== 'string') return null;
	return { type: value.type, generation: str(value.generation), cursor: str(value.cursor), body: value.body };
}

const parseFrame = parseServerFrame;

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

/**
 * The same socket reached from the portal's server through the edge, so a page
 * load can read one snapshot without the browser. `edge` is http(s)://host.
 */
export function monitorUrlForEdge(edge: string, shop: string): string {
	const base = edge.replace(/\/+$/, '').replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
	return `${base}${MONITOR_PATH}?shop=${encodeURIComponent(shop)}`;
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
