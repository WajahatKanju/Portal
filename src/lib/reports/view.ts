/**
 * One shop's numbers for one period, built once and shared by every report tab.
 * Pure. `now` comes from the server's clock at load time so SSR-less pages and tests agree.
 */
import type { Order, ShopData } from '../shop/portal-data';
import {
	byDay, byHour, categoryMix, coverage, delta, expenseSummary, groupProducts, heat, inWindow, kpis, mainCurrency,
	notSelling, paymentMix, productRows, stockHealth, treasurySummary, windowFor, startOfDay, type Period
} from './analytics';

export const parsePeriod = (raw: string | null): Period => (raw === 'today' || raw === '7d' || raw === '30d' || raw === 'all' ? raw : '7d');

const DAY = 86_400_000;

export function inPeriod(orders: readonly Order[], w: { from: number; to: number }): Order[] {
	// "All synced" keeps undated orders too; any real window needs a time.
	return orders.filter((o) => (w.from === Number.NEGATIVE_INFINITY ? true : inWindow(o.occurredAt, w)));
}

export function buildView(feed: ShopData, period: Period, now: number) {
	const w = windowFor(period, now);
	const orders = inPeriod(feed.orders, w);
	const prevOrders = w.prev ? inPeriod(feed.orders, w.prev) : [];
	const currency = mainCurrency(feed.orders);
	const sameCurrency = orders.filter((o) => o.currency === currency);
	const k = kpis(sameCurrency);
	const prev = w.prev ? kpis(prevOrders.filter((o) => o.currency === currency)) : null;
	const days = byDay(sameCurrency, w.from, now);
	const rows = productRows(sameCurrency, feed.catalog);
	const cov = coverage(feed.orders);
	const spanDays = Number.isFinite(w.from) ? Math.max(1, Math.round((startOfDay(now) - startOfDay(w.from)) / DAY) + 1) : Math.max(1, cov.days);
	const expenses = expenseSummary(feed.expenses, currency, w, now);
	const margin = rows.reduce((s, r) => s + (r.profit ?? 0), 0);
	const hasCosts = rows.some((r) => r.profit !== null);
	return {
		period, w, now, currency, orders: sameCurrency, otherCurrencies: [...new Set(orders.map((o) => o.currency))].filter((c) => c !== currency),
		k, prev, change: {
			revenue: prev ? delta(k.revenue, prev.revenue) : null,
			orders: prev ? delta(k.orders, prev.orders) : null,
			average: prev ? delta(k.average, prev.average) : null,
			units: prev ? delta(k.units, prev.units) : null
		},
		days, hours: byHour(sameCurrency), heat: heat(sameCurrency), payments: paymentMix(sameCurrency),
		rows, groups: groupProducts(rows), categories: categoryMix(rows), spanDays, cov,
		hasLines: sameCurrency.some((o) => o.lines.length > 0),
		stock: stockHealth(feed.inventory, feed.catalog, rows, spanDays),
		idle: notSelling(rows, feed.catalog, feed.inventory),
		expenses, hasExpenses: feed.expenses.length > 0,
		treasury: feed.treasury ? treasurySummary(feed.treasury, currency, w, now) : null,
		/** Revenue minus catalog-cost of what sold. Null without line items and costs. */
		grossProfit: hasCosts ? margin : null,
		/** What is left after the shop's own expenses in the same window. */
		net: hasCosts && feed.expenses.length ? margin - expenses.total : null
	};
}
export type ReportView = ReturnType<typeof buildView>;
