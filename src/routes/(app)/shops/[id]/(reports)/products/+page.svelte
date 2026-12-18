<script lang="ts">
	import { page } from '$app/state';
	import Donut from '../../../../../../lib/charts/Donut.svelte';
	import HBars from '../../../../../../lib/charts/HBars.svelte';
	import Kpi from '../../../../../../lib/charts/Kpi.svelte';
	import { ago, moneyWhole, num, pct, plural, shortMoney } from '../../../../../../lib/reports/fmt';
	import { buildView, parsePeriod } from '../../../../../../lib/reports/view';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const feed = $derived(data.feed!);
	const v = $derived(buildView(feed, parsePeriod(page.url.searchParams.get('p')), Date.parse(data.generatedAt)));
	const whole = $derived(moneyWhole(v.currency));
	const short = $derived(shortMoney(v.currency));

	type Metric = 'revenue' | 'units' | 'profit';
	let metric = $state<Metric>('revenue');
	let q = $state('');
	const value = (g: { revenue: number; units: number; profit: number | null }) => (metric === 'revenue' ? g.revenue : metric === 'units' ? g.units : (g.profit ?? 0));
	const show = (n: number) => (metric === 'units' ? plural(n, 'unit') : whole(n));
	const ranked = $derived([...v.groups].filter((g) => g.product.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => value(b) - value(a)));
	const hasProfit = $derived(v.groups.some((g) => g.profit !== null));
	const margin = $derived(v.k.revenue && v.grossProfit !== null ? v.grossProfit / v.k.revenue : null);
	let open = $state<string | null>(null);

	// Catalog-only fallback for a POS that sends prices but not what was in each sale.
	const catalogRows = $derived(
		feed.catalog.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase())).map((c) => {
			const price = Number(c.priceMinor);
			const cost = Number(c.costMinor);
			return { ...c, price, cost, margin: price > 0 && cost > 0 ? (price - cost) / price : null };
		})
	);
</script>

<svelte:head><title>Products · {data.shopName} · Portal</title></svelte:head>

{#if !v.hasLines}
	<section class="card rep-card enter">
		<header><h3>What's in each sale isn't reaching the portal yet</h3><p>Sales totals are shown, but product-level results (what sold, how many, which variant) need the POS to send the items of each order. Until then, here is the shop's price list.</p></header>
	</section>
{:else}
	<div class="kpis">
		<Kpi label="Items sold" value={v.k.units} format={num} change={v.change.units} />
		<Kpi label="Products sold" value={v.groups.length} format={num} hint="{plural(v.rows.length, 'variant')} in total" />
		{#if data.canMoney}
		<Kpi label="Gross profit" value={v.grossProfit ?? 0} format={whole} hint={v.grossProfit === null ? 'no cost prices in catalog' : 'sales minus cost'} tone="ok" />
		<Kpi label="Profit margin" value={(margin ?? 0) * 100} format={(n) => `${n.toFixed(1)}%`} hint={margin === null ? 'needs cost prices' : 'of sales'} />
		{/if}
	</div>

	<div class="pair">
		<section class="card rep-card enter" style="--i: 1">
			<header><h3>Sales by category</h3></header>
			<Donut title="Sales by category" slices={v.categories.map((c) => ({ ...c, display: short(c.value) }))} center={String(v.categories.length)} caption="categories" />
		</section>
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Top sellers</h3>
				<div class="chips" role="group" aria-label="Rank by">
					<button class="chip-btn" type="button" aria-pressed={metric === 'revenue'} onclick={() => (metric = 'revenue')}>Sales</button>
					<button class="chip-btn" type="button" aria-pressed={metric === 'units'} onclick={() => (metric = 'units')}>Units</button>
					{#if hasProfit}<button class="chip-btn" type="button" aria-pressed={metric === 'profit'} onclick={() => (metric = 'profit')}>Profit</button>{/if}
				</div>
			</header>
			<HBars rows={[...v.groups].sort((a, b) => value(b) - value(a)).slice(0, 6).map((g) => ({ label: g.product, value: Math.max(0, value(g)), display: show(value(g)), sub: g.category }))} />
		</section>
	</div>

	<section class="card rep-card enter" style="--i: 3">
		<header><h3>Every product</h3><p>Tap one to see its variants.</p></header>
		<input class="input search" type="search" placeholder="Search products" aria-label="Search products" bind:value={q} />
		{#if ranked.length === 0}<p class="muted">No products match.</p>{/if}
		<ul class="rows">
			{#each ranked as g (g.product)}
				<li style="display:grid">
					<button class="prow" type="button" aria-expanded={open === g.product} onclick={() => (open = open === g.product ? null : g.product)}>
						<div class="txt"><b>{g.product}</b><span>{g.category} · {plural(g.units, 'unit')}{g.variants.length > 1 ? ` · ${plural(g.variants.length, 'variant')}` : ''}</span></div>
						<span class="amt">{show(value(g))}</span>
					</button>
					{#if open === g.product}
						<ul class="rows sub">
							{#each g.variants as r (r.sku)}
								<li>
									<div class="txt"><b>{r.variant ?? r.name}</b><span>{plural(r.units, 'unit')} · {pct(r.share)} of sales · last sold {ago(r.lastSoldAt, v.now)}</span></div>
									<span class="amt">{whole(r.revenue)}{#if r.profit !== null}<small class="gain"> +{whole(r.profit)}</small>{/if}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<section class="card rep-card enter" style="--i: 4">
		<header><h3>Not selling</h3><p>On the price list, but nothing sold in this period. Most cash tied up first.</p></header>
		{#if v.idle.length === 0}
			<p class="muted">Everything on the shelf sold at least once.</p>
		{:else}
			<ul class="rows">
				{#each v.idle.slice(0, 8) as c (c.sku)}
					<li><div class="txt"><b>{c.name}</b><span>{c.category} · {num(c.onHand)} on hand</span></div>{#if data.canMoney}<span class="amt">{whole(c.tiedUp)}</span>{/if}</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

{#if !v.hasLines}
	<section class="card rep-card enter" style="--i: 1">
		<header><h3>Price list</h3><p>{plural(catalogRows.length, 'product')}</p></header>
		<input class="input search" type="search" placeholder="Search products" aria-label="Search products" bind:value={q} />
		<ul class="rows">
			{#each catalogRows as c (c.sku)}
				<li>
					<div class="txt"><b>{#if c.picture}{c.picture} {/if}{c.name}</b><span>{c.category || 'Uncategorised'}{c.margin !== null ? ` · ${pct(c.margin)} margin` : ''}</span></div>
					<span class="amt">{whole(c.price)}</span>
				</li>
			{:else}
				<li><span class="muted">No products reported yet.</span></li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.prow { all: unset; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; cursor: pointer; padding: 2px 0; }
	.prow:focus-visible { outline: 2px solid var(--primary); outline-offset: 4px; border-radius: 6px; }
	.sub { margin: 8px 0 4px 14px; padding-left: 12px; border-left: 2px solid var(--border-gold); animation: fade-up 0.25s var(--ease) both; }
	.gain { color: var(--success); font-weight: 600; }
</style>
