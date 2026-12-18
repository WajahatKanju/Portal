/**
 * Report maths for the read-only views. Pure: no fetch, no Svelte, no clock
 * (callers pass `now`). Works on whatever the shop has synced, so every result
 * says how much data it covered instead of pretending to be a full ledger.
 *
 * Money is Number minor units here because it feeds charts; the feed's own
 * values stay strings until they get this far. Only settled orders count as
 * revenue; corrections and voids are shown separately.
 */
import type { CatalogItem, InventoryItem, Order } from '../shop/portal-data';
import type { MonitorExpense, MonitorTreasury } from '../shop/monitor';

const DAY = 86_400_000;
const num = (s: string) => {
	const n = Number(s);
	return Number.isFinite(n) ? n : 0;
};

export type Period = 'today' | '7d' | '30d' | 'all';
export const periods: { id: Period; label: string; /** Reads after "In": "In the last 7 days". */ phrase: string }[] = [
	{ id: 'today', label: 'Today', phrase: 'today' },
	{ id: '7d', label: '7 days', phrase: 'the last 7 days' },
	{ id: '30d', label: '30 days', phrase: 'the last 30 days' },
	{ id: 'all', label: 'All synced', phrase: 'everything synced so far' }
];

export const startOfDay = (t: number) => {
	const d = new Date(t);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
};

/** [from, to) for a period, plus the equal-length period before it (null for "all"). */
export function windowFor(period: Period, now: number): { from: number; to: number; prev: { from: number; to: number } | null } {
	const to = now + 1;
	if (period === 'all') return { from: Number.NEGATIVE_INFINITY, to, prev: null };
	const days = period === 'today' ? 1 : period === '7d' ? 7 : 30;
	const from = startOfDay(now) - (days - 1) * DAY;
	return { from, to, prev: { from: from - days * DAY, to: from } };
}

const timeOf = (iso: string | null) => (iso ? Date.parse(iso) : Number.NaN);
export const inWindow = (iso: string | null, w: { from: number; to: number }) => {
	const t = timeOf(iso);
	return Number.isFinite(t) && t >= w.from && t < w.to;
};

/** The next local midnight; a day is 23 or 25 hours across a clock change. */
const nextDay = (d: number) => startOfDay(d + DAY * 1.5);

export const settled = (orders: readonly Order[]) => orders.filter((o) => o.status === 'settled');

export interface Kpis {
	revenue: number;
	orders: number;
	average: number;
	units: number;
	corrections: number;
	voided: number;
}
export function kpis(orders: readonly Order[]): Kpis {
	let revenue = 0;
	let units = 0;
	let count = 0;
	let corrections = 0;
	let voided = 0;
	for (const o of orders) {
		if (o.status === 'correction') corrections += 1;
		if (o.status === 'voided') voided += 1;
		if (o.status !== 'settled') continue;
		count += 1;
		revenue += num(o.totalMinor);
		for (const l of o.lines) units += l.quantity;
	}
	return { revenue, orders: count, average: count ? Math.floor(revenue / count) : 0, units, corrections, voided };
}

/** Percent change, or null when there is nothing to compare with. */
export const delta = (now: number, before: number): number | null =>
	before > 0 ? ((now - before) / before) * 100 : null;

export interface DayBucket { day: number; revenue: number; orders: number }
/** One bucket per calendar day from `from` to the day of `now`; gaps are zero, not missing. */
export function byDay(orders: readonly Order[], from: number, now: number): DayBucket[] {
	const dated = orders.filter((o) => o.status === 'settled' && Number.isFinite(timeOf(o.occurredAt)));
	const first = Number.isFinite(from) ? startOfDay(from) : dated.length ? startOfDay(Math.min(...dated.map((o) => timeOf(o.occurredAt)))) : startOfDay(now);
	const out: DayBucket[] = [];
	const index = new Map<number, DayBucket>();
	for (let d = first; d <= startOfDay(now); d = nextDay(d)) {
		const b = { day: d, revenue: 0, orders: 0 };
		out.push(b);
		index.set(d, b);
	}
	for (const o of dated) {
		const b = index.get(startOfDay(timeOf(o.occurredAt)));
		if (!b) continue;
		b.revenue += num(o.totalMinor);
		b.orders += 1;
	}
	return out;
}

export interface HourBucket { hour: number; revenue: number; orders: number }
export function byHour(orders: readonly Order[]): HourBucket[] {
	const out = Array.from({ length: 24 }, (_, hour) => ({ hour, revenue: 0, orders: 0 }));
	for (const o of orders) {
		const t = timeOf(o.occurredAt);
		if (o.status !== 'settled' || !Number.isFinite(t)) continue;
		const b = out[new Date(t).getHours()];
		b.revenue += num(o.totalMinor);
		b.orders += 1;
	}
	return out;
}

/** weekday (0 = Sunday) x hour order counts, for the heat map. */
export function heat(orders: readonly Order[]): { cells: number[][]; max: number } {
	const cells = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
	let max = 0;
	for (const o of orders) {
		const t = timeOf(o.occurredAt);
		if (o.status !== 'settled' || !Number.isFinite(t)) continue;
		const d = new Date(t);
		const v = ++cells[d.getDay()][d.getHours()];
		if (v > max) max = v;
	}
	return { cells, max };
}

export interface Share { label: string; value: number; share: number }
const shares = (map: Map<string, number>): Share[] => {
	const total = [...map.values()].reduce((a, b) => a + b, 0);
	return [...map.entries()]
		.map(([label, value]) => ({ label, value, share: total ? value / total : 0 }))
		.sort((a, b) => b.value - a.value);
};

export function paymentMix(orders: readonly Order[]): Share[] {
	const m = new Map<string, number>();
	for (const o of orders) if (o.status === 'settled') m.set(o.paymentMethod || 'Not recorded', (m.get(o.paymentMethod || 'Not recorded') ?? 0) + num(o.totalMinor));
	return shares(m);
}

export interface ProductRow {
	/** Product name; the variant is a separate row under it. */
	key: string;
	name: string;
	sku: string;
	variant: string | null;
	product: string;
	category: string;
	units: number;
	revenue: number;
	orders: number;
	/** Revenue minus catalog cost, or null when the catalog has no cost for it. */
	profit: number | null;
	/** Share of all revenue in the period. */
	share: number;
	lastSoldAt: number | null;
}

/** Sales per SKU. Needs line items; without them the list is empty and callers say so. */
export function productRows(orders: readonly Order[], catalog: readonly CatalogItem[]): ProductRow[] {
	const bySku = new Map(catalog.map((c) => [c.sku, c]));
	const rows = new Map<string, ProductRow>();
	let total = 0;
	for (const o of orders) {
		if (o.status !== 'settled') continue;
		const t = timeOf(o.occurredAt);
		for (const l of o.lines) {
			const cat = bySku.get(l.sku);
			const revenue = l.quantity * num(l.unitPriceMinor);
			total += revenue;
			let r = rows.get(l.sku);
			if (!r) {
				const product = l.product ?? cat?.product ?? l.name;
				r = {
					key: l.sku, name: l.name, sku: l.sku, variant: l.variant ?? cat?.variant ?? null, product,
					category: cat?.category || 'Uncategorised', units: 0, revenue: 0, orders: 0,
					profit: cat && num(cat.costMinor) > 0 ? 0 : null, share: 0, lastSoldAt: null
				};
				rows.set(l.sku, r);
			}
			r.units += l.quantity;
			r.revenue += revenue;
			r.orders += 1;
			if (r.profit !== null && cat) r.profit += l.quantity * (num(l.unitPriceMinor) - num(cat.costMinor));
			if (Number.isFinite(t) && (r.lastSoldAt === null || t > r.lastSoldAt)) r.lastSoldAt = t;
		}
	}
	for (const r of rows.values()) r.share = total ? r.revenue / total : 0;
	return [...rows.values()].sort((a, b) => b.revenue - a.revenue);
}

export interface ProductGroup {
	product: string;
	category: string;
	units: number;
	revenue: number;
	profit: number | null;
	variants: ProductRow[];
}
/** Rows with the same product name fold into one group; a plain product is a group of one. */
export function groupProducts(rows: readonly ProductRow[]): ProductGroup[] {
	const g = new Map<string, ProductGroup>();
	for (const r of rows) {
		let x = g.get(r.product);
		if (!x) g.set(r.product, (x = { product: r.product, category: r.category, units: 0, revenue: 0, profit: 0, variants: [] }));
		x.units += r.units;
		x.revenue += r.revenue;
		x.profit = x.profit === null || r.profit === null ? null : x.profit + r.profit;
		x.variants.push(r);
	}
	return [...g.values()].sort((a, b) => b.revenue - a.revenue);
}

export function categoryMix(rows: readonly ProductRow[]): Share[] {
	const m = new Map<string, number>();
	for (const r of rows) m.set(r.category, (m.get(r.category) ?? 0) + r.revenue);
	return shares(m);
}

/** Catalog items nothing sold in the window, most valuable shelf first. */
export function notSelling(rows: readonly ProductRow[], catalog: readonly CatalogItem[], stock: readonly InventoryItem[]) {
	const sold = new Set(rows.map((r) => r.sku));
	const onHand = new Map<string, number>();
	for (const s of stock) onHand.set(s.sku, (onHand.get(s.sku) ?? 0) + num(s.onHand));
	return catalog
		.filter((c) => !sold.has(c.sku))
		.map((c) => ({ ...c, onHand: onHand.get(c.sku) ?? 0, tiedUp: (onHand.get(c.sku) ?? 0) * num(c.costMinor) }))
		.sort((a, b) => b.tiedUp - a.tiedUp);
}

export interface StockRow {
	sku: string;
	name: string;
	category: string;
	onHand: number;
	available: number;
	lowAt: number;
	state: 'out' | 'low' | 'ok';
	/** Days the stock lasts at the recent selling rate, or null when nothing sold. */
	cover: number | null;
	costValue: number;
	retailValue: number;
	picture: string;
}
export interface StockHealth {
	rows: StockRow[];
	out: number;
	low: number;
	ok: number;
	costValue: number;
	retailValue: number;
}
export function stockHealth(
	stock: readonly InventoryItem[],
	catalog: readonly CatalogItem[],
	sold: readonly ProductRow[],
	days: number
): StockHealth {
	const cat = new Map(catalog.map((c) => [c.sku, c]));
	const perDay = new Map(sold.map((r) => [r.sku, r.units / Math.max(days, 1)]));
	const bySku = new Map<string, { name: string; onHand: number; available: number }>();
	for (const s of stock) {
		const x = bySku.get(s.sku) ?? { name: s.name, onHand: 0, available: 0 };
		x.onHand += num(s.onHand);
		x.available += num(s.available);
		bySku.set(s.sku, x);
	}
	const rows: StockRow[] = [...bySku.entries()].map(([sku, x]) => {
		const c = cat.get(sku);
		const lowAt = c ? num(c.lowAt) : 5;
		const rate = perDay.get(sku) ?? 0;
		return {
			sku, name: c?.name ?? x.name, category: c?.category || 'Uncategorised',
			onHand: x.onHand, available: x.available, lowAt,
			state: x.available <= 0 ? 'out' : x.available <= lowAt ? 'low' : 'ok',
			cover: rate > 0 ? x.available / rate : null,
			costValue: x.onHand * (c ? num(c.costMinor) : 0),
			retailValue: x.onHand * (c ? num(c.priceMinor) : 0),
			picture: c?.picture ?? ''
		};
	});
	rows.sort((a, b) => ({ out: 0, low: 1, ok: 2 })[a.state] - ({ out: 0, low: 1, ok: 2 })[b.state] || (a.cover ?? 1e9) - (b.cover ?? 1e9) || a.name.localeCompare(b.name));
	return {
		rows,
		out: rows.filter((r) => r.state === 'out').length,
		low: rows.filter((r) => r.state === 'low').length,
		ok: rows.filter((r) => r.state === 'ok').length,
		costValue: rows.reduce((s, r) => s + r.costValue, 0),
		retailValue: rows.reduce((s, r) => s + r.retailValue, 0)
	};
}

export interface ExpenseSummary {
	total: number;
	count: number;
	byCategory: Share[];
	byDay: { day: number; amount: number }[];
	biggest: MonitorExpense[];
}
export function expenseSummary(expenses: readonly MonitorExpense[], currency: string, w: { from: number; to: number }, now: number): ExpenseSummary {
	const mine = expenses.filter((e) => e.currency === currency && inWindow(e.paidAt, w));
	const cat = new Map<string, number>();
	const days = new Map<number, number>();
	let total = 0;
	for (const e of mine) {
		const a = num(e.amountMinor);
		total += a;
		cat.set(e.category, (cat.get(e.category) ?? 0) + a);
		const d = startOfDay(Date.parse(e.paidAt));
		days.set(d, (days.get(d) ?? 0) + a);
	}
	const first = Number.isFinite(w.from) ? startOfDay(w.from) : mine.length ? Math.min(...days.keys()) : startOfDay(now);
	const byDayList: { day: number; amount: number }[] = [];
	for (let d = first; d <= startOfDay(now); d = nextDay(d)) byDayList.push({ day: d, amount: days.get(d) ?? 0 });
	return {
		total, count: mine.length, byCategory: shares(cat), byDay: byDayList,
		biggest: [...mine].sort((a, b) => num(b.amountMinor) - num(a.amountMinor)).slice(0, 5)
	};
}

export interface TreasurySummary {
	balance: number;
	accounts: { id: string; name: string; kind: string; balance: number; share: number }[];
	moneyIn: number;
	moneyOut: number;
	byDay: { day: number; in: number; out: number }[];
	recent: TreasuryMovementView[];
}
export interface TreasuryMovementView { id: string; account: string; direction: 'in' | 'out'; amount: number; at: number; note: string }
export function treasurySummary(t: MonitorTreasury, currency: string, w: { from: number; to: number }, now: number): TreasurySummary {
	const accounts = t.accounts.filter((a) => a.currency === currency);
	const names = new Map(t.accounts.map((a) => [a.id, a.name]));
	const balance = accounts.reduce((s, a) => s + num(a.balanceMinor), 0);
	const moves = t.movements.filter((m) => m.currency === currency && inWindow(m.occurredAt, w));
	let moneyIn = 0;
	let moneyOut = 0;
	const days = new Map<number, { in: number; out: number }>();
	for (const m of moves) {
		const a = num(m.amountMinor);
		const d = startOfDay(Date.parse(m.occurredAt));
		const x = days.get(d) ?? { in: 0, out: 0 };
		if (m.direction === 'in') (moneyIn += a), (x.in += a);
		else (moneyOut += a), (x.out += a);
		days.set(d, x);
	}
	const first = Number.isFinite(w.from) ? startOfDay(w.from) : moves.length ? Math.min(...days.keys()) : startOfDay(now);
	const byDayList: { day: number; in: number; out: number }[] = [];
	for (let d = first; d <= startOfDay(now); d = nextDay(d)) byDayList.push({ day: d, ...(days.get(d) ?? { in: 0, out: 0 }) });
	return {
		balance,
		accounts: accounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind, balance: num(a.balanceMinor), share: balance ? num(a.balanceMinor) / balance : 0 })).sort((a, b) => b.balance - a.balance),
		moneyIn, moneyOut, byDay: byDayList,
		recent: [...moves].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt)).slice(0, 12)
			.map((m) => ({ id: m.id, account: names.get(m.accountId) ?? m.accountId, direction: m.direction, amount: num(m.amountMinor), at: Date.parse(m.occurredAt), note: m.note }))
	};
}

/** The currency most orders are in, so mixed-currency owners get one headline currency. */
export function mainCurrency(orders: readonly Order[], fallback = 'PKR'): string {
	const c = new Map<string, number>();
	for (const o of orders) c.set(o.currency, (c.get(o.currency) ?? 0) + 1);
	return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
}

/** "How much data is this?" in words, shown under every chart. */
export function coverage(orders: readonly Order[]): { first: number | null; last: number | null; count: number; days: number } {
	const ts = orders.map((o) => timeOf(o.occurredAt)).filter(Number.isFinite);
	if (!ts.length) return { first: null, last: null, count: orders.length, days: 0 };
	const first = Math.min(...ts);
	const last = Math.max(...ts);
	return { first, last, count: orders.length, days: Math.max(1, Math.round((startOfDay(last) - startOfDay(first)) / DAY) + 1) };
}

/** Compact money for tight spaces: 1.2k, 3.4M. Input minor units. */
export function compact(minor: number): string {
	const v = minor / 100;
	const a = Math.abs(v);
	if (a >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
	if (a >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
	if (a >= 1e4) return `${(v / 1e3).toFixed(1)}k`;
	return Math.round(v).toLocaleString('en-US');
}

/** "1001" from "ORD-1001" or "3-5017". Long ids (UUIDs) are cut to their first group. */
export function receiptNo(orderId: string): string {
	const tail = orderId.split('-').pop() ?? orderId;
	return /^\d+$/.test(tail) ? tail : orderId.slice(0, 8);
}

/**
 * What a sale was, in words a cashier would use: "Basmati Rice 5 kg + 2 more".
 * Without line items we can only say how it was paid and where.
 */
export function describeOrder(o: Pick<Order, 'orderId' | 'lines' | 'paymentMethod' | 'terminalName'>): string {
	if (o.lines.length === 0) return o.paymentMethod ? `${o.paymentMethod} sale` : 'Sale';
	const first = o.lines[0];
	const name = first.quantity > 1 ? `${first.quantity} × ${first.name}` : first.name;
	return o.lines.length === 1 ? name : `${name} + ${o.lines.length - 1} more`;
}

export interface CounterRow {
	id: string;
	name: string;
	orders: number;
	revenue: number;
	average: number;
	units: number;
	/** Share of the branch's revenue. */
	share: number;
	cashiers: { name: string; orders: number; revenue: number }[];
	lastSaleAt: number | null;
	/** Hour (0-23) with the most orders, or null. */
	peakHour: number | null;
}

/** One row per counter, busiest first. Orders with no counter are grouped as "Unassigned". */
export function counterRows(orders: readonly Order[]): CounterRow[] {
	const map = new Map<string, CounterRow & { hours: number[]; staff: Map<string, { orders: number; revenue: number }> }>();
	let total = 0;
	for (const o of orders) {
		if (o.status !== 'settled') continue;
		const id = o.terminalId ?? '—';
		let r = map.get(id);
		if (!r) {
			r = { id, name: o.terminalName ?? (o.terminalId ? o.terminalId : 'Unassigned'), orders: 0, revenue: 0, average: 0, units: 0, share: 0, cashiers: [], lastSaleAt: null, peakHour: null, hours: new Array(24).fill(0), staff: new Map() };
			map.set(id, r);
		}
		const rev = num(o.totalMinor);
		total += rev;
		r.orders += 1;
		r.revenue += rev;
		for (const l of o.lines) r.units += l.quantity;
		const t = timeOf(o.occurredAt);
		if (Number.isFinite(t)) {
			r.hours[new Date(t).getHours()] += 1;
			if (r.lastSaleAt === null || t > r.lastSaleAt) r.lastSaleAt = t;
		}
		if (o.cashier) {
			const c = r.staff.get(o.cashier) ?? { orders: 0, revenue: 0 };
			c.orders += 1;
			c.revenue += rev;
			r.staff.set(o.cashier, c);
		}
	}
	return [...map.values()]
		.map(({ hours, staff, ...r }) => ({
			...r,
			average: r.orders ? Math.floor(r.revenue / r.orders) : 0,
			share: total ? r.revenue / total : 0,
			peakHour: Math.max(...hours) > 0 ? hours.indexOf(Math.max(...hours)) : null,
			cashiers: [...staff.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue)
		}))
		.sort((a, b) => b.revenue - a.revenue);
}

/** True when at least one order says which counter it came from. */
export const hasCounters = (orders: readonly Order[]) => orders.some((o) => o.terminalId);
