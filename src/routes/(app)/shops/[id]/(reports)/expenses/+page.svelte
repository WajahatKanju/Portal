<script lang="ts">
	import { page } from '$app/state';
	import AreaChart from '../../../../../../lib/charts/AreaChart.svelte';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import HBars from '../../../../../../lib/charts/HBars.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { dayLabel, moneyWhole, num, pct, plural, shortMoney } from '../../../../../../lib/reports/fmt';
	import { inWindow } from '../../../../../../lib/reports/analytics';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const feed = $derived(data.feed!);
	const v = $derived(buildView(feed, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const whole = $derived(moneyWhole(v.currency));
	const short = $derived(shortMoney(v.currency));
	const e = $derived(v.expenses);
	const ratio = $derived(v.k.revenue ? e.total / v.k.revenue : null);
	const all = $derived(feed.expenses.filter((x) => x.currency === v.currency && inWindow(x.paidAt, v.w)).sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt)));
	let cat = $state('all');
	let limit = $state(20);
	const listed = $derived(all.filter((x) => cat === 'all' || x.category === cat));
</script>

<svelte:head><title>Expenses · {data.shopName} · Portal</title></svelte:head>

{#if !data.canMoney}
	<section class="card empty-hint enter"><h3>Owners only</h3><p>Expenses are shown to people with access to the shop's money.</p></section>
{:else if !v.hasExpenses}
	<section class="card empty-hint enter">
		<h3>No expenses reported yet</h3>
		<p>When this shop's POS records expenses (rent, wages, power, supplies), they show up here with totals and charts.</p>
	</section>
{:else}
	<div class="kpis three">
		<Kpi label="Spent" value={e.total} format={whole} tone="warn" />
		<Kpi label="Payments" value={e.count} format={num} hint="in this period" />
		<Kpi label="Share of sales" value={(ratio ?? 0) * 100} format={(n) => `${n.toFixed(1)}%`} hint={ratio === null ? 'no sales to compare' : `${whole(v.k.revenue)} in sales`} tone={ratio !== null && ratio > 0.4 ? 'bad' : undefined} />
	</div>

	{#if e.count === 0}
		<section class="card empty-hint"><h3>Nothing spent in this period</h3><p>Try a longer period.</p></section>
	{:else}
		<section class="card rep-card enter" style="--i: 1">
			<header><h3>Spending by day</h3></header>
			<AreaChart points={e.byDay.map((d) => ({ label: dayLabel(d.day), value: d.amount }))} format={whole} title="Expenses by day" color="var(--c3)" />
		</section>
		<div class="pair">
			<section class="card rep-card enter" style="--i: 2">
				<header><h3>Where it goes</h3></header>
				<Donut title="Expenses by category" slices={e.byCategory.map((c) => ({ ...c, display: short(c.value) }))} center={short(e.total)} caption="spent" />
			</section>
			<section class="card rep-card enter" style="--i: 3">
				<header><h3>Biggest payments</h3></header>
				<HBars rows={e.biggest.map((x) => ({ label: x.category, value: Number(x.amountMinor), display: whole(Number(x.amountMinor)), sub: `${dayLabel(Date.parse(x.paidAt))}${x.note ? ` · ${x.note}` : ''}`, tone: 'warn' }))} />
			</section>
		</div>
		<section class="card rep-card enter" style="--i: 4">
			<header><h3>All expenses</h3><p>{plural(listed.length, 'payment')}</p></header>
			<div class="chips" role="group" aria-label="Category">
				<button class="chip-btn" type="button" aria-pressed={cat === 'all'} onclick={() => (cat = 'all')}>All</button>
				{#each e.byCategory as c (c.label)}<button class="chip-btn" type="button" aria-pressed={cat === c.label} onclick={() => (cat = c.label)}>{c.label} · {pct(c.share)}</button>{/each}
			</div>
			<ul class="rows">
				{#each listed.slice(0, limit) as x (x.id)}
					<li><div class="txt"><b>{x.category}</b><span>{dayLabel(Date.parse(x.paidAt))}{x.note ? ` · ${x.note}` : ''}{x.method ? ` · ${x.method}` : ''}</span></div><span class="amt out">{whole(Number(x.amountMinor))}</span></li>
				{/each}
			</ul>
			{#if listed.length > limit}<button class="btn small" type="button" onclick={() => (limit += 20)}>Show 20 more</button>{/if}
		</section>
	{/if}
{/if}
