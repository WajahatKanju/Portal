<script lang="ts">
	import { page } from '$app/state';
	import AreaChart from '../../../../../../lib/charts/AreaChart.svelte';
	import BarChart from '../../../../../../lib/charts/BarChart.svelte';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import HBars from '../../../../../../lib/charts/HBars.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { describeOrder } from '../../../../../../lib/reports/analytics';
	import { ago, dayLabel, hourName, hourShort, moneyIn, moneyWhole, num, plural, shortMoney, timeOf } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import { periods } from '../../../../../../lib/reports/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const feed = $derived(data.feed!);
	const v = $derived(buildView(feed, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const money = $derived(moneyIn(v.currency));
	const whole = $derived(moneyWhole(v.currency));
	const short = $derived(shortMoney(v.currency));
	const label = $derived(periods.find((p) => p.id === v.period)?.phrase ?? '');
	const peakHour = $derived(v.hours.reduce((b, h) => (h.orders > b.orders ? h : b), v.hours[0]));
	const recent = $derived([...v.orders].sort((a, b) => Date.parse(b.occurredAt ?? '') - Date.parse(a.occurredAt ?? '')).slice(0, 6));
	const profitRows = $derived(
		v.grossProfit === null
			? []
			: [
					{ label: 'Sales', value: v.k.revenue, display: whole(v.k.revenue) },
					{ label: 'Gross profit (sales minus cost of goods)', value: Math.max(0, v.grossProfit), display: whole(v.grossProfit), tone: 'ok' as const },
					...(v.hasExpenses ? [{ label: 'Shop expenses', value: v.expenses.total, display: whole(v.expenses.total), tone: 'warn' as const }] : []),
					...(v.net !== null ? [{ label: v.net >= 0 ? 'Left over' : 'Short by', value: Math.abs(v.net), display: whole(v.net), tone: v.net >= 0 ? ('ok' as const) : ('bad' as const) }] : [])
				]
	);
</script>

<svelte:head><title>Overview · {data.shopName} · Portal</title></svelte:head>

{#if v.otherCurrencies.length}<p class="note">Showing {v.currency}. Sales in {v.otherCurrencies.join(', ')} are not added in.</p>{/if}

{#if v.k.orders > 0}
	<p class="story enter">
		{label[0].toUpperCase() + label.slice(1)}, <b>{data.shopName}</b> took <b>{whole(v.k.revenue)}</b> from <b>{plural(v.k.orders, 'order')}</b>{#if v.hasLines}, selling <b>{plural(v.k.units, 'item')}</b>{/if}.
		Busiest hour: <b>{peakHour.orders ? hourName(peakHour.hour) : '—'}</b>.
		{#if v.stock.out + v.stock.low > 0}<a href="/shops/{data.shopId}/stock">{plural(v.stock.out + v.stock.low, 'product')} need restocking →</a>{/if}
	</p>
{/if}

<div class="kpis">
	<Kpi label="Sales" value={v.k.revenue} format={whole} change={v.change.revenue} spark={v.days.map((d) => d.revenue)} />
	<Kpi label="Orders" value={v.k.orders} format={num} change={v.change.orders} spark={v.days.map((d) => d.orders)} />
	<Kpi label="Average order" value={v.k.average} format={whole} change={v.change.average} />
	{#if v.hasLines}
		<Kpi label="Items sold" value={v.k.units} format={num} change={v.change.units} />
	{:else}
		<Kpi label="Needs attention" value={v.k.corrections + v.k.voided} format={num} hint="corrected or voided orders" tone={v.k.corrections + v.k.voided ? 'warn' : 'ok'} />
	{/if}
</div>

{#if v.k.orders === 0}
	<section class="card empty-hint enter">
		<h3>No sales in this period</h3>
		<p>Try a longer period. {v.cov.count ? `This shop has synced ${plural(v.cov.count, 'order')} in all.` : 'Sales appear here as soon as the POS syncs them.'}</p>
	</section>
{:else}
	<section class="card rep-card enter" style="--i: 1">
		<header><h3>Sales over time</h3><p>Each point is one day of settled orders.</p></header>
		<AreaChart points={v.days.map((d) => ({ label: dayLabel(d.day), value: d.revenue, note: plural(d.orders, 'order') }))} format={whole} title="Sales by day" />
	</section>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>When customers buy</h3><p>Orders by hour of the day.</p></header>
			<BarChart bars={v.hours.slice(Math.max(0, v.hours.findIndex((h) => h.orders > 0)), v.hours.findLastIndex((h) => h.orders > 0) + 1).map((h) => ({ label: hourShort(h.hour), value: h.orders, note: whole(h.revenue) }))} format={(n) => plural(n, 'order')} title="Orders by hour" every={2} />
		</section>
		<section class="card rep-card enter" style="--i: 3">
			<header><h3>How they pay</h3><p>Share of sales by payment method.</p></header>
			<Donut title="Payment methods" slices={v.payments.map((p) => ({ ...p, display: short(p.value) }))} center={short(v.k.revenue)} caption="total" />
		</section>
	</div>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 4">
			<header><h3>Best sellers</h3><p>By sales value.</p></header>
			{#if v.hasLines}
				<HBars rows={v.groups.slice(0, 5).map((g) => ({ label: g.product, value: g.revenue, display: whole(g.revenue), sub: `${plural(g.units, 'unit')} sold` }))} />
				<a class="hint" href="/shops/{data.shopId}/products">All products →</a>
			{:else}
				<p class="muted">This POS has not sent what was in each sale yet, so we can show totals but not products.</p>
			{/if}
		</section>
		<section class="card rep-card enter" style="--i: 5">
			<header><h3>Stock right now</h3><p>{plural(v.stock.rows.length, 'product')} on the shelf.</p></header>
			<HBars
				rows={[
					{ label: 'Out of stock', value: v.stock.out, display: String(v.stock.out), tone: 'bad' },
					{ label: 'Running low', value: v.stock.low, display: String(v.stock.low), tone: 'warn' },
					{ label: 'Healthy', value: v.stock.ok, display: String(v.stock.ok), tone: 'ok' }
				]}
			/>
			<a class="hint" href="/shops/{data.shopId}/stock">Open stock →</a>
		</section>
	</div>
{/if}

{#if profitRows.length}
	<section class="card rep-card enter" style="--i: 6">
		<header><h3>What the shop kept</h3><p>Sales, less what the goods cost, less the shop's own expenses.</p></header>
		<HBars rows={profitRows} />
		<p class="note">Cost of goods uses each product's cost price in the catalog.</p>
	</section>
{/if}

<div class="pair">
	{#if v.treasury}
		<section class="card rep-card enter" style="--i: 7">
			<header><h3>Money on hand</h3><p>Across {plural(v.treasury.accounts.length, 'account')}.</p></header>
			<strong class="big">{whole(v.treasury.balance)}</strong>
			<a class="hint" href="/shops/{data.shopId}/money">Open money →</a>
		</section>
	{/if}
	<section class="card rep-card enter" style="--i: 8">
		<header><h3>Latest orders</h3></header>
		{#if recent.length === 0}
			<p class="muted">No orders in this period.</p>
		{:else}
			<ul class="rows">
				{#each recent as o (o.orderId)}
					<li>
						<div class="txt"><b><a href="/shops/{data.shopId}/orders/{encodeURIComponent(o.orderId)}">{describeOrder(o)}</a></b><span>{timeOf(o.occurredAt)}{o.terminalName ? ` · ${o.terminalName}` : ''}{o.paymentMethod ? ` · ${o.paymentMethod}` : ''}</span></div>
						<span class="amt">{money(Number(o.totalMinor))}</span>
					</li>
				{/each}
			</ul>
			<a class="hint" href="/shops/{data.shopId}/orders">All orders →</a>
		{/if}
	</section>
</div>

<p class="note">
	Based on {plural(v.cov.count, 'synced order')}{v.cov.first ? ` from ${dayLabel(v.cov.first)} to ${dayLabel(v.cov.last ?? v.cov.first)}` : ''}. POS last seen {ago(feed.lastSeenAt ? Date.parse(feed.lastSeenAt) : null, v.now)}.
</p>

<style>
	.big { font-size: clamp(1.8rem, 6vw, 2.6rem); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
</style>
