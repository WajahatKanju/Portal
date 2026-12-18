<script lang="ts">
	import { page } from '$app/state';
	import AreaChart from '../../../../../../lib/charts/AreaChart.svelte';
	import BarChart from '../../../../../../lib/charts/BarChart.svelte';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import Heatmap from '../../../../../../lib/charts/Heatmap.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { describeOrder, hasCounters, receiptNo } from '../../../../../../lib/reports/analytics';
	import { dayLabel, hourName, hourShort, moneyIn, moneyWhole, num, pct, plural, shortMoney, timeOf, weekdays } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const v = $derived(buildView(data.feed!, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const money = $derived(moneyIn(v.currency));
	const whole = $derived(moneyWhole(v.currency));
	const short = $derived(shortMoney(v.currency));

	const bestDay = $derived(v.days.reduce((b, d) => (d.revenue > b.revenue ? d : b), v.days[0] ?? { day: 0, revenue: 0, orders: 0 }));
	const weekdayTotals = $derived(v.heat.cells.map((row) => row.reduce((a, b) => a + b, 0)));
	const bestWeekday = $derived(weekdayTotals.indexOf(Math.max(...weekdayTotals)));
	const peak = $derived(v.hours.reduce((b, h) => (h.orders > b.orders ? h : b), v.hours[0]));
	const firstHour = $derived(v.hours.findIndex((h) => h.orders > 0));
	const lastHour = $derived(v.hours.findLastIndex((h) => h.orders > 0));
	const trading = $derived(firstHour < 0 ? [] : v.hours.slice(firstHour, lastHour + 1));

	let q = $state('');
	let method = $state('all');
	let status = $state('all');
	let counter = $state('all');
	const counters = $derived([...new Map(v.orders.filter((o) => o.terminalId).map((o) => [o.terminalId!, o.terminalName ?? o.terminalId!] as const)).entries()]);
	const methods = $derived([...new Set(v.orders.map((o) => o.paymentMethod).filter(Boolean))]);
	const shown = $derived(
		[...v.orders]
			.filter((o) => (method === 'all' || o.paymentMethod === method) && (status === 'all' || o.status === status) && (counter === 'all' || o.terminalId === counter) &&
					[describeOrder(o), o.orderId, o.cashier ?? '', o.terminalName ?? '', o.lines.map((l) => l.name).join(' ')].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
			.sort((a, b) => Date.parse(b.occurredAt ?? '') - Date.parse(a.occurredAt ?? ''))
	);
	let limit = $state(25);
	const sizes = $derived(v.orders.filter((o) => o.status === 'settled').map((o) => Number(o.totalMinor)).sort((a, b) => a - b));
	const median = $derived(sizes.length ? sizes[Math.floor(sizes.length / 2)] : 0);
	const biggest = $derived(sizes.length ? sizes[sizes.length - 1] : 0);
	const statusPills = $derived([
		{ id: 'settled', label: 'Settled', n: v.orders.filter((o) => o.status === 'settled').length, tone: 'ok' },
		{ id: 'correction', label: 'Corrected', n: v.k.corrections, tone: 'warn' },
		{ id: 'voided', label: 'Voided', n: v.k.voided, tone: 'bad' }
	]);
</script>

<svelte:head><title>Sales · {data.shopName} · Portal</title></svelte:head>

{#if v.otherCurrencies.length}<p class="note">Showing {v.currency}. Sales in {v.otherCurrencies.join(', ')} are not added in.</p>{/if}

<div class="kpis">
	<Kpi label="Sales" value={v.k.revenue} format={whole} change={v.change.revenue} />
	<Kpi label="Orders" value={v.k.orders} format={num} change={v.change.orders} />
	<Kpi label="Average order" value={v.k.average} format={whole} change={v.change.average} />
	<Kpi label="Typical order" value={median} format={whole} hint="the middle order" />
</div>

{#if v.k.orders === 0}
	<section class="card empty-hint enter"><h3>No sales in this period</h3><p>Try a longer period.</p></section>
{:else}
	<p class="story enter">
		Best day: <b>{dayLabel(bestDay.day)}</b> ({whole(bestDay.revenue)}). Strongest weekday: <b>{weekdays[bestWeekday]}</b>. Busiest hour: <b>{peak.orders ? hourName(peak.hour) : '—'}</b>. Biggest single order: <b>{whole(biggest)}</b>.
	</p>

	<section class="card rep-card enter" style="--i: 1">
		<header><h3>Sales by day</h3><p>Settled orders only.</p></header>
		<AreaChart points={v.days.map((d) => ({ label: dayLabel(d.day), value: d.revenue, note: plural(d.orders, 'order') }))} format={whole} title="Sales by day" />
	</section>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Orders per day</h3></header>
			<BarChart bars={v.days.map((d) => ({ label: dayLabel(d.day), value: d.orders, note: whole(d.revenue) }))} format={(n) => plural(n, 'order')} title="Orders per day" every={Math.max(1, Math.ceil(v.days.length / 6))} color="var(--c2)" />
		</section>
		<section class="card rep-card enter" style="--i: 3">
			<header><h3>Sales by hour</h3><p>What the till takes at each hour of the day.</p></header>
			<BarChart bars={trading.map((h) => ({ label: hourShort(h.hour), value: h.revenue, note: plural(h.orders, 'order') }))} format={whole} title="Sales by hour" every={2} color="var(--c3)" />
		</section>
	</div>

	<section class="card rep-card enter" style="--i: 4">
		<header><h3>Busy times</h3><p>Darker squares are busier. Find the hours worth staffing.</p></header>
		<Heatmap cells={v.heat.cells} max={v.heat.max} title="Orders by weekday and hour" />
	</section>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 5">
			<header><h3>How customers pay</h3></header>
			<Donut title="Payment methods" slices={v.payments.map((p) => ({ ...p, display: short(p.value) }))} center={short(v.k.revenue)} caption="total" />
		</section>
		<section class="card rep-card enter" style="--i: 6">
			<header><h3>Order health</h3><p>Corrections and voids need a look.</p></header>
			<ul class="rows">
				{#each statusPills as s (s.id)}
					<li><div class="txt"><b>{s.label}</b><span>{pct(v.orders.length ? s.n / v.orders.length : 0)} of orders</span></div><span class="pill {s.tone}">{num(s.n)}</span></li>
				{/each}
			</ul>
		</section>
	</div>
{/if}

<section class="card rep-card enter" style="--i: 7">
	<header><h3>Every order</h3><p>{plural(shown.length, 'order')} in this period.</p></header>
	<div class="row">
		<input class="input search" type="search" placeholder="Search item, cashier or receipt" aria-label="Search orders" bind:value={q} />
		<div class="chips" role="group" aria-label="Payment method">
			<button class="chip-btn" type="button" aria-pressed={method === 'all'} onclick={() => (method = 'all')}>Any payment</button>
			{#each methods as m (m)}<button class="chip-btn" type="button" aria-pressed={method === m} onclick={() => (method = m)}>{m}</button>{/each}
		</div>
		{#if hasCounters(v.orders)}
			<div class="chips" role="group" aria-label="Counter">
				<button class="chip-btn" type="button" aria-pressed={counter === 'all'} onclick={() => (counter = 'all')}>All counters</button>
				{#each counters as [id, name] (id)}<button class="chip-btn" type="button" aria-pressed={counter === id} onclick={() => (counter = id)}>{name}</button>{/each}
			</div>
		{/if}
		<div class="chips" role="group" aria-label="Order status">
			<button class="chip-btn" type="button" aria-pressed={status === 'all'} onclick={() => (status = 'all')}>All</button>
			{#each statusPills as s (s.id)}{#if s.n}<button class="chip-btn" type="button" aria-pressed={status === s.id} onclick={() => (status = s.id)}>{s.label}</button>{/if}{/each}
		</div>
	</div>
	{#if shown.length === 0}
		<p class="muted">No orders match.</p>
	{:else}
		<ul class="rows">
			{#each shown.slice(0, limit) as o (o.orderId)}
				<li>
					<div class="txt">
						<b><a href="/shops/{data.shopId}/orders/{encodeURIComponent(o.orderId)}">{describeOrder(o)}</a></b>
						<span>{timeOf(o.occurredAt)}{o.terminalName ? ` · ${o.terminalName}` : ''}{o.cashier ? ` · ${o.cashier}` : ''}{o.paymentMethod ? ` · ${o.paymentMethod}` : ''}{o.lines.length ? ` · ${plural(o.lines.reduce((s, l) => s + l.quantity, 0), 'item')}` : ''} · #{receiptNo(o.orderId)}</span>
					</div>
					<span class="row" style="gap:8px">{#if o.status !== 'settled'}<span class="pill {o.status === 'voided' ? 'bad' : 'warn'}">{o.status}</span>{/if}<span class="amt">{money(Number(o.totalMinor))}</span></span>
				</li>
			{/each}
		</ul>
		{#if shown.length > limit}<button class="btn small" type="button" onclick={() => (limit += 25)}>Show 25 more</button>{/if}
	{/if}
</section>
<p class="note">Based on {plural(v.cov.count, 'synced order')}. The POS sends its most recent sales; older ones are not listed here.</p>
