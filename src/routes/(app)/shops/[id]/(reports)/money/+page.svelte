<script lang="ts">
	import { page } from '$app/state';
	import AreaChart from '../../../../../../lib/charts/AreaChart.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { dayLabel, moneyWhole, num, pct, plural, timeOf } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const v = $derived(buildView(data.feed!, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const whole = $derived(moneyWhole(v.currency));
	const t = $derived(v.treasury);
	const kindIcon: Record<string, string> = { cash: '💵', bank: '🏦', wallet: '📱' };
</script>

<svelte:head><title>Money · {data.shopName} · Portal</title></svelte:head>

{#if !data.canMoney}
	<section class="card empty-hint enter"><h3>Owners only</h3><p>Money accounts are shown to people with access to the shop's money.</p></section>
{:else if !t}
	<section class="card empty-hint enter">
		<h3>No money accounts reported yet</h3>
		<p>When this shop's POS reports its cash drawer, bank and wallet accounts, balances and movements appear here.</p>
	</section>
{:else}
	<div class="kpis three">
		<Kpi label="Money on hand" value={t.balance} format={whole} hint={plural(t.accounts.length, "account")} />
		<Kpi label="Came in" value={t.moneyIn} format={whole} tone="ok" hint="this period" />
		<Kpi label="Went out" value={t.moneyOut} format={whole} tone="warn" hint="this period" />
	</div>

	<section class="card rep-card enter" style="--i: 1">
		<header><h3>Accounts</h3><p>Where the money sits right now.</p></header>
		<ul class="rows">
			{#each t.accounts as a (a.id)}
				<li style="display:grid; gap:8px">
					<div class="row spread" style="flex-wrap:nowrap">
						<div class="txt"><b>{kindIcon[a.kind] ?? '💰'} {a.name}</b><span>{pct(a.share)} of the total</span></div>
						<span class="amt">{whole(a.balance)}</span>
					</div>
					<div class="bar"><i style="width:{a.share * 100}%"></i></div>
				</li>
			{/each}
		</ul>
	</section>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Money in</h3></header>
			<AreaChart points={t.byDay.map((d) => ({ label: dayLabel(d.day), value: d.in }))} format={whole} title="Money in by day" color="var(--c2)" />
		</section>
		<section class="card rep-card enter" style="--i: 3">
			<header><h3>Money out</h3></header>
			<AreaChart points={t.byDay.map((d) => ({ label: dayLabel(d.day), value: d.out }))} format={whole} title="Money out by day" color="var(--c5)" />
		</section>
	</div>

	<section class="card rep-card enter" style="--i: 4">
		<header><h3>Latest movements</h3></header>
		{#if t.recent.length === 0}
			<p class="muted">No movements in this period.</p>
		{:else}
			<ul class="rows">
				{#each t.recent as m (m.id)}
					<li><div class="txt"><b>{m.note || (m.direction === 'in' ? 'Money in' : 'Money out')}</b><span>{m.account} · {timeOf(new Date(m.at).toISOString())}</span></div><span class="amt {m.direction}">{m.direction === 'in' ? '+' : '−'}{whole(m.amount)}</span></li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.bar { height: 8px; border-radius: 99px; background: var(--alt); overflow: hidden; }
	.bar i { display: block; height: 100%; background: var(--c1); border-radius: 99px; transform-origin: left; animation: fill 0.9s var(--ease) both; }
	@keyframes fill { from { transform: scaleX(0); } }
</style>
