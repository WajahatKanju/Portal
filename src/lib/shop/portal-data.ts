/**
 * Portal's read model for a single shop, built from the Sync monitor snapshot.
 *
 * Sync's confirmed contract carries recent sales and stock rows. Sales are what
 * the portal presents as orders; a sale and an order share `order_id`. Optional
 * presentation fields (line items, customer, payment method, product name) are
 * passed through when a producer sends them and simply omitted otherwise, so
 * the same code works against the real Sync server and the local mock.
 *
 * Pure: no fetch, no Svelte, no storage. Money stays integer minor units.
 */
import type { MonitorCatalogItem, MonitorExpense, MonitorLine, MonitorSnapshot, MonitorStockItem, MonitorTreasury } from './monitor';

export type OrderStatus = 'settled' | 'correction' | 'voided' | 'unknown';

export interface OrderLine {
	sku: string;
	name: string;
	quantity: number;
	unitPriceMinor: string;
	variant?: string;
	product?: string;
}

export interface Order {
	orderId: string;
	shopId: string;
	currency: string;
	totalMinor: string;
	occurredAt: string | null;
	status: OrderStatus;
	customer: string;
	paymentMethod: string;
	lines: OrderLine[];
	/** The counter that rang it up and the cashier, when the POS says. */
	terminalId?: string;
	terminalName?: string;
	cashier?: string;
}

export interface InventoryItem {
	sku: string;
	name: string;
	location: string;
	onHand: string;
	reserved: string;
	available: string;
	updatedAt: string | null;
	/** True when available stock is at or below the low-stock threshold. */
	lowStock: boolean;
}

export interface CatalogItem {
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
	product?: string;
	variant?: string;
}

export interface SalesSummary {
	currency: string;
	totalMinor: string;
	orderCount: number;
	/** Integer minor units, rounded down, as a string. */
	averageMinor: string;
	itemCount: number;
}

export interface ShopData {
	status: MonitorSnapshot['status'];
	orders: Order[];
	inventory: InventoryItem[];
	catalog: CatalogItem[];
	summary: SalesSummary[];
	notifications: MonitorSnapshot['recentNotifications'];
	expenses: MonitorExpense[];
	treasury: MonitorTreasury | null;
	lastSeenAt: string | null;
	asOf: string | null;
}

/** A product at or below this available quantity is called low. */
export const LOW_STOCK_THRESHOLD = 5;

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

const normalizeStatus = (raw: string | undefined): OrderStatus => {
	switch ((raw ?? '').trim().toLowerCase()) {
		case 'settled':
		case 'completed':
		case 'paid':
			return 'settled';
		case 'correction':
		case 'refunded':
		case 'partially_refunded':
			return 'correction';
		case 'voided':
		case 'cancelled':
		case 'canceled':
			return 'voided';
		case '':
			return 'settled';
		default:
			return 'unknown';
	}
};

const linesOf = (lines: MonitorLine[] | undefined): OrderLine[] =>
	(lines ?? []).map((line) => ({
		sku: line.sku,
		name: line.name || line.sku,
		quantity: line.quantity,
		unitPriceMinor: line.unitPriceMinor,
		...(line.variant ? { variant: line.variant } : {}),
		...(line.product ? { product: line.product } : {})
	}));

function compareOrders(a: { occurredAt: string | null; orderId: string }, b: { occurredAt: string | null; orderId: string }) {
	const at = a.occurredAt ? Date.parse(a.occurredAt) : Number.NEGATIVE_INFINITY;
	const bt = b.occurredAt ? Date.parse(b.occurredAt) : Number.NEGATIVE_INFINITY;
	if (Number.isFinite(at) && Number.isFinite(bt) && at !== bt) return bt - at;
	if (Number.isFinite(at) !== Number.isFinite(bt)) return Number.isFinite(bt) ? 1 : -1;
	if (!Number.isFinite(at)) return 0; // undated: keep the order Sync sent
	return a.orderId.localeCompare(b.orderId);
}

/** Recent sales as orders, newest first. */
export function ordersFrom(snapshot: MonitorSnapshot, shopId: string): Order[] {
	return snapshot.recentSales
		.map<Order>((sale) => ({
			orderId: sale.orderId,
			shopId,
			currency: sale.currency,
			totalMinor: sale.totalMinor,
			occurredAt: sale.occurredAt,
			status: normalizeStatus(sale.status),
			customer: sale.customer ?? 'Walk-in',
			paymentMethod: sale.paymentMethod ?? '',
			lines: linesOf(sale.lines),
			...(sale.terminalId ? { terminalId: sale.terminalId } : {}),
			...(sale.terminalName ? { terminalName: sale.terminalName } : {}),
			...(sale.cashier ? { cashier: sale.cashier } : {})
		}))
		.sort(compareOrders);
}

export function orderFrom(snapshot: MonitorSnapshot, shopId: string, orderId: string): Order | null {
	return ordersFrom(snapshot, shopId).find((order) => order.orderId === orderId) ?? null;
}

const integer = (raw: string): number | null => {
	const n = Number(raw);
	return Number.isSafeInteger(n) ? n : null;
};

/** Stock rows, sorted by name and SKU. A row without a name falls back to its SKU. */
export function inventoryFrom(snapshot: MonitorSnapshot): InventoryItem[] {
	return snapshot.stock
		.map((row: MonitorStockItem): InventoryItem => {
			const available = row.available;
			const n = integer(available);
			return {
				sku: row.sku,
				name: row.name || row.sku,
				location: row.location,
				onHand: row.onHand,
				reserved: row.reserved,
				available,
				updatedAt: row.updatedAt ?? null,
				lowStock: n !== null && n <= LOW_STOCK_THRESHOLD
			};
		})
		.sort((a, b) => a.name.localeCompare(b.name) || a.sku.localeCompare(b.sku) || a.location.localeCompare(b.location));
}

/** Catalog items from snapshot, sorted by name. */
export function catalogFrom(snapshot: MonitorSnapshot): CatalogItem[] {
	return snapshot.catalog
		.map((item: MonitorCatalogItem): CatalogItem => ({
			id: item.id,
			name: item.name,
			sku: item.sku,
			priceMinor: item.priceMinor,
			costMinor: item.costMinor,
			category: item.category,
			picture: item.picture,
			unit: item.unit,
			lowAt: item.lowAt,
			updatedAt: item.updatedAt,
			...(item.product ? { product: item.product } : {}),
			...(item.variant ? { variant: item.variant } : {})
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Totals per currency, counted from the snapshot's recent orders. Uses BigInt so
 * a long-valued minor amount can never lose precision.
 * `itemCount` counts units only when line items were sent.
 */
export function summaryFrom(orders: Order[]): SalesSummary[] {
	const byCurrency = new Map<string, { total: bigint; count: number; items: number }>();
	for (const order of orders) {
		const current = byCurrency.get(order.currency) ?? { total: 0n, count: 0, items: 0 };
		current.total += BigInt(order.totalMinor);
		current.count += 1;
		for (const line of order.lines) current.items += line.quantity;
		byCurrency.set(order.currency, current);
	}
	return [...byCurrency.entries()]
		.map(([currency, value]) => ({
			currency,
			totalMinor: value.total.toString(),
			orderCount: value.count,
			averageMinor: value.count ? (value.total / BigInt(value.count)).toString() : '0',
			itemCount: value.items
		}))
		.sort((a, b) => a.currency.localeCompare(b.currency));
}

export function shopDataFrom(snapshot: MonitorSnapshot, shopId: string): ShopData {
	const orders = ordersFrom(snapshot, shopId);
	return {
		status: snapshot.status,
		orders,
		inventory: inventoryFrom(snapshot),
		catalog: catalogFrom(snapshot),
		summary: summaryFrom(orders),
		notifications: snapshot.recentNotifications,
		expenses: snapshot.expenses,
		treasury: snapshot.treasury,
		lastSeenAt: snapshot.lastSeenAt,
		asOf: snapshot.asOf
	};
}

/** Defensive parse of the JSON body the portal's own API returns. */
export function parseShopData(body: unknown): ShopData | null {
	if (!isRecord(body) || !Array.isArray(body.orders) || !Array.isArray(body.inventory) || !Array.isArray(body.catalog)) return null;
	const orders = body.orders.flatMap<Order>((raw) => {
		if (!isRecord(raw)) return [];
		const orderId = typeof raw.orderId === 'string' ? raw.orderId : '';
		const currency = typeof raw.currency === 'string' ? raw.currency : '';
		const totalMinor = typeof raw.totalMinor === 'string' ? raw.totalMinor : '';
		if (!orderId || !currency || !/^-?\d+$/.test(totalMinor)) return [];
		return [{
			orderId,
			shopId: typeof raw.shopId === 'string' ? raw.shopId : '',
			currency,
			totalMinor,
			occurredAt: typeof raw.occurredAt === 'string' ? raw.occurredAt : null,
			status: normalizeStatus(typeof raw.status === 'string' ? raw.status : undefined),
			customer: typeof raw.customer === 'string' ? raw.customer : 'Walk-in',
			paymentMethod: typeof raw.paymentMethod === 'string' ? raw.paymentMethod : '',
			...(typeof raw.terminalId === 'string' && raw.terminalId ? { terminalId: raw.terminalId } : {}),
			...(typeof raw.terminalName === 'string' && raw.terminalName ? { terminalName: raw.terminalName } : {}),
			...(typeof raw.cashier === 'string' && raw.cashier ? { cashier: raw.cashier } : {}),
			lines: Array.isArray(raw.lines)
				? raw.lines.flatMap<OrderLine>((line) => {
						if (!isRecord(line)) return [];
						const sku = typeof line.sku === 'string' ? line.sku : '';
						const unitPriceMinor = typeof line.unitPriceMinor === 'string' ? line.unitPriceMinor : '';
						const quantity = typeof line.quantity === 'number' ? line.quantity : 0;
						if (!sku || !/^-?\d+$/.test(unitPriceMinor)) return [];
						return [{
							sku,
							name: typeof line.name === 'string' ? line.name : sku,
							quantity,
							unitPriceMinor,
							...(typeof line.variant === 'string' && line.variant ? { variant: line.variant } : {}),
							...(typeof line.product === 'string' && line.product ? { product: line.product } : {})
						}];
					})
				: []
		}];
	});
	const inventory = body.inventory.flatMap<InventoryItem>((raw) => {
		if (!isRecord(raw)) return [];
		const sku = typeof raw.sku === 'string' ? raw.sku : '';
		if (!sku) return [];
		return [{
			sku,
			name: typeof raw.name === 'string' ? raw.name : sku,
			location: typeof raw.location === 'string' ? raw.location : '',
			onHand: typeof raw.onHand === 'string' ? raw.onHand : '0',
			reserved: typeof raw.reserved === 'string' ? raw.reserved : '0',
			available: typeof raw.available === 'string' ? raw.available : '0',
			updatedAt: typeof raw.updateAt === 'string' ? raw.updateAt : null,
			lowStock: raw.lowStock === true
		}];
	});
	const catalog = body.catalog.flatMap<CatalogItem>((raw) => {
		if (!isRecord(raw)) return [];
		const id = typeof raw.id === 'string' ? raw.id : '';
		const sku = typeof raw.sku === 'string' ? raw.sku : '';
		if (!id || !sku) return [];
		return [{
			id,
			name: typeof raw.name === 'string' ? raw.name : id,
			sku,
			priceMinor: typeof raw.priceMinor === 'string' ? raw.priceMinor : '0',
			costMinor: typeof raw.costMinor === 'string' ? raw.costMinor : '0',
			category: typeof raw.category === 'string' ? raw.category : '',
			picture: typeof raw.picture === 'string' ? raw.picture : '',
			unit: typeof raw.unit === 'string' ? raw.unit : '',
			lowAt: typeof raw.lowAt === 'string' ? raw.lowAt : '5',
			updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
			...(typeof raw.product === 'string' && raw.product ? { product: raw.product } : {}),
			...(typeof raw.variant === 'string' && raw.variant ? { variant: raw.variant } : {})
		}];
	});
	const summary = Array.isArray(body.summary)
		? body.summary.flatMap<SalesSummary>((raw) => {
				if (!isRecord(raw)) return [];
				const currency = typeof raw.currency === 'string' ? raw.currency : '';
				const totalMinor = typeof raw.totalMinor === 'string' ? raw.totalMinor : '';
				if (!currency || !/^-?\d+$/.test(totalMinor)) return [];
				return [{
					currency,
					totalMinor,
					orderCount: typeof raw.orderCount === 'number' ? raw.orderCount : 0,
					averageMinor: typeof raw.averageMinor === 'string' ? raw.averageMinor : '0',
					itemCount: typeof raw.itemCount === 'number' ? raw.itemCount : 0
				}];
			})
		: [];
	const notifications = Array.isArray(body.notifications) ? (body.notifications as ShopData['notifications']) : [];
	const expenses = Array.isArray(body.expenses) ? (body.expenses as ShopData['expenses']) : [];
	const treasury = isRecord(body.treasury) && Array.isArray(body.treasury.accounts) && Array.isArray(body.treasury.movements)
		? (body.treasury as unknown as MonitorTreasury)
		: null;
	return {
		status: body.status === 'live' || body.status === 'catching-up' ? body.status : 'last-synced',
		orders,
		inventory,
		catalog,
		summary,
		notifications,
		expenses,
		treasury,
		lastSeenAt: typeof body.lastSeenAt === 'string' ? body.lastSeenAt : null,
		asOf: typeof body.asOf === 'string' ? body.asOf : null
	};
}
