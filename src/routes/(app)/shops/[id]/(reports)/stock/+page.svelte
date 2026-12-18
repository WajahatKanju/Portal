<script lang="ts">
	import { page } from '$app/state';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import HBars from '../../../../../../lib/charts/HBars.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { moneyWhole, num, plural } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	// Stock is "now"; the selling rate that drives days-of-cover uses the last 30 days.
	const v = $derived(buildView(data.feed!, parsePeriod('30d'), Date.parse(data.generatedAt)));
	const whole = $derived(moneyWhole(v.currency));
	let q = $state('');
	let filter = $state<'all' | 'out' | 'low' | 'ok'>('all');
	const shown = $derived(v.stock.rows.filter((r) => (filter === 'all' || r.state === filter) && (r.name + r.sku + r.category).toLowerCase().includes(q.trim().toLowerCase())));
	const tone = { out: 'bad', low: 'warn', ok: 'ok' } as const;
	const word = { out: 'Out', low: 'Low', ok: 'OK' } as const;
	const byCategory = $derived.by(() => {
		const m = new Map<string, number>();
		for (const r of v.stock.rows) m.set(r.category, (m.get(r.category) ?? 0) + r.costValue);
		const total = [...m.values()].reduce((a, b) => a + b, 0);
		return [...m.entries()].map(([label, value]) => ({ label, value, share: total ? value / total : 0, display: whole(value) })).sort((a, b) => b.value - a.value);
	});
	const soon = $derived(v.stock.rows.filter((r) => r.cover !== null && r.cover <= 7 && r.state !== 'out').slice(0, 6));
</script>

<svelte:head><title>Stock · {data.shopName} · Portal</title></svelte:head>

<div class="kpis">
	<Kpi label="Products" value={v.stock.rows.length} format={num} />
	<Kpi label="Out of stock" value={v.stock.out} format={num} tone={v.stock.out ? 'bad' : 'ok'} />
	<Kpi label="Running low" value={v.stock.low} format={num} tone={v.stock.low ? 'warn' : 'ok'} />
	{#if data.canMoney}
		<Kpi label="Stock value (at cost)" value={v.stock.costValue} format={whole} hint="{whole(v.stock.retailValue)} at shelf prices" />
	{:else}
		<Kpi label="Stock value (shelf price)" value={v.stock.retailValue} format={whole} />
	{/if}
</div>

{#if v.stock.rows.length === 0}
	<section class="card empty-hint enter"><h3>No stock reported yet</h3><p>Stock appears here once the POS syncs its shelves.</p></section>
{:else}
	<div class="pair">
		<section class="card rep-card enter" style="--i: 1">
			<header><h3>Shelf health</h3></header>
			<Donut title="Stock health" slices={[
				{ label: 'Healthy', value: v.stock.ok, share: v.stock.ok / v.stock.rows.length },
				{ label: 'Running low', value: v.stock.low, share: v.stock.low / v.stock.rows.length },
				{ label: 'Out of stock', value: v.stock.out, share: v.stock.out / v.stock.rows.length }
			].filter((s) => s.value > 0).map((s) => ({ ...s, display: String(s.value) }))} center={String(v.stock.rows.length)} caption="products" />
		</section>
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Running out soon</h3><p>Days left at the last 30 days' selling pace.</p></header>
			<HBars rows={soon.map((r) => ({ label: r.name, value: 8 - (r.cover ?? 0), display: `${Math.max(0, Math.round(r.cover ?? 0))} days`, sub: `${num(r.available)} left`, tone: (r.cover ?? 9) <= 2 ? 'bad' : 'warn' }))} empty="Nothing is about to run out at the current pace." />
		</section>
	</div>

	{#if data.canMoney}
	<section class="card rep-card enter" style="--i: 3">
		<header><h3>Cash tied up on shelves</h3><p>Stock value at cost, by category.</p></header>
		<HBars rows={byCategory.map((c) => ({ label: c.label, value: c.value, display: c.display }))} />
	</section>
	{/if}

	<section class="card rep-card enter" style="--i: 4">
		<header><h3>All products</h3><p>{plural(shown.length, 'product')}</p></header>
		<div class="row">
			<input class="input search" type="search" placeholder="Search products" aria-label="Search products" bind:value={q} />
			<div class="chips" role="group" aria-label="Filter">
				{#each [['all', 'All'], ['out', 'Out'], ['low', 'Low'], ['ok', 'OK']] as [id, label] (id)}
					<button class="chip-btn" type="button" aria-pressed={filter === id} onclick={() => (filter = id as typeof filter)}>{label}</button>
				{/each}
			</div>
		</div>
		<ul class="rows">
			{#each shown as r (r.sku)}
				<li>
					<div class="txt"><b>{#if r.picture}{r.picture} {/if}{r.name}</b><span>{r.category} · {r.cover === null ? 'no recent sales' : `about ${Math.round(r.cover)} days left`}</span></div>
					<span class="row" style="gap:10px"><span class="amt">{num(r.available)}</span><span class="pill {tone[r.state]}">{word[r.state]}</span></span>
				</li>
			{/each}
		</ul>
	</section>
{/if}
