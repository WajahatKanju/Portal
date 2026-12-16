<script lang="ts">
	import { page } from '$app/state';
	import BarChart from '../../../../../../lib/charts/BarChart.svelte';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import HBars from '../../../../../../lib/charts/HBars.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { counterRows, hasCounters } from '../../../../../../lib/reports/analytics';
	import { ago, hourName, hourShort, moneyWhole, num, pct, plural, shortMoney } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const v = $derived(buildView(data.feed!, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const whole = $derived(moneyWhole(v.currency));
	const short = $derived(shortMoney(v.currency));
	const rows = $derived(counterRows(v.orders));
	const named = $derived(hasCounters(v.orders));
	let pick = $state<string | null>(null);
	const open = $derived(rows.find((r) => r.id === pick) ?? rows[0] ?? null);
	// Orders per hour for the chosen counter.
	const hours = $derived.by(() => {
		const h = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, revenue: 0 }));
		for (const o of v.orders) {
			if (o.status !== 'settled' || (open && (o.terminalId ?? '—') !== open.id) || !o.occurredAt) continue;
			const b = h[new Date(o.occurredAt).getHours()];
			b.orders += 1;
			b.revenue += Number(o.totalMinor);
		}
		const first = h.findIndex((x) => x.orders > 0);
		return first < 0 ? [] : h.slice(first, h.findLastIndex((x) => x.orders > 0) + 1);
	});
	const cashiers = $derived.by(() => {
		const m = new Map<string, { name: string; orders: number; revenue: number; counters: Set<string> }>();
		for (const r of rows) for (const c of r.cashiers) {
			const x = m.get(c.name) ?? { name: c.name, orders: 0, revenue: 0, counters: new Set<string>() };
			x.orders += c.orders;
			x.revenue += c.revenue;
			x.counters.add(r.name);
			m.set(c.name, x);
		}
		return [...m.values()].sort((a, b) => b.revenue - a.revenue);
	});
</script>

<svelte:head><title>Counters · {data.shopName} · Portal</title></svelte:head>

{#if !named}
	<section class="card empty-hint enter">
		<h3>Counters aren't reported yet</h3>
		<p>When this branch's tills tell the portal which counter rang up each sale, you will see every counter and cashier here: who is busiest, who sells the most, and when each counter peaks.</p>
	</section>
{:else}
	<div class="kpis">
		<Kpi label="Counters trading" value={rows.filter((r) => r.id !== '—').length} format={num} />
		<Kpi label="Busiest counter" value={rows[0]?.orders ?? 0} format={(n) => `${num(n)} orders`} hint={rows[0]?.name} />
		<Kpi label="Biggest baskets" value={[...rows].sort((a, b) => b.average - a.average)[0]?.average ?? 0} format={whole} hint={[...rows].sort((a, b) => b.average - a.average)[0]?.name} />
		<Kpi label="Cashiers on shift" value={cashiers.length} format={num} />
	</div>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 1">
			<header><h3>Sales by counter</h3><p>Share of this branch's sales.</p></header>
			<HBars rows={rows.map((r) => ({ label: r.name, value: r.revenue, display: whole(r.revenue), sub: `${plural(r.orders, 'order')} · avg ${whole(r.average)}${r.peakHour !== null ? ` · peaks ${hourName(r.peakHour)}` : ''}` }))} />
		</section>
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Counter share</h3></header>
			<Donut title="Sales by counter" slices={rows.map((r) => ({ label: r.name, value: r.revenue, share: r.share, display: short(r.revenue) }))} center={String(rows.length)} caption="counters" />
		</section>
	</div>

	<section class="card rep-card enter" style="--i: 3">
		<header><h3>One counter, hour by hour</h3><p>Pick a counter to see when it is busy.</p></header>
		<div class="chips" role="group" aria-label="Counter">
			{#each rows as r (r.id)}<button class="chip-btn" type="button" aria-pressed={open?.id === r.id} onclick={() => (pick = r.id)}>{r.name}</button>{/each}
		</div>
		{#if open}
			<BarChart bars={hours.map((h) => ({ label: hourShort(h.hour), value: h.orders, note: whole(h.revenue) }))} format={(n) => plural(n, 'order')} title="{open.name} orders by hour" every={2} color="var(--c2)" />
			<p class="note">Last sale {ago(open.lastSaleAt, v.now)}.</p>
		{/if}
	</section>

	<section class="card rep-card enter" style="--i: 4">
		<header><h3>Cashiers</h3><p>Who rang up what, and on which counters.</p></header>
		<ul class="rows">
			{#each cashiers as c (c.name)}
				<li>
					<div class="txt"><b>{c.name}</b><span>{[...c.counters].join(', ')}</span></div>
					<span class="amt">{whole(c.revenue)}<small class="muted"> · {plural(c.orders, 'order')}</small></span>
				</li>
			{/each}
			{#if cashiers.length === 0}<li><span class="muted">The tills have not said who was on each counter.</span></li>{/if}
		</ul>
	</section>
{/if}
