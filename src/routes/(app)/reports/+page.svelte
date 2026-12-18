<script lang="ts">
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import '../../../lib/reports/reports.css';
	import AreaChart from '../../../lib/charts/AreaChart.svelte';
	import BarChart from '../../../lib/charts/BarChart.svelte';
	import Donut from '../../../lib/charts/Donut.svelte';
	import Heatmap from '../../../lib/charts/Heatmap.svelte';
	import HBars from '../../../lib/charts/HBars.svelte';
	import Kpi from '../../../lib/charts/Kpi.svelte';
	import Sparkline from '../../../lib/charts/Sparkline.svelte';
	import { counterRows, hasCounters, mainCurrency, periods } from '../../../lib/reports/analytics';
	import { dayLabel, hourName, hourShort, moneyWhole, num, pct, plural, shortMoney } from '../../../lib/reports/fmt';
	import { mergeFeeds } from '../../../lib/reports/merge';
	import { buildView, parsePeriod } from '../../../lib/reports/view';
	import { initials } from '../../../lib/shell/branch-nav';
	import PeriodPicker from '../../../lib/ui/PeriodPicker.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const now = $derived(Date.parse(data.generatedAt));
	const period = $derived(parsePeriod(page.url.searchParams.get('p')));
	const phrase = $derived(periods.find((p) => p.id === period)?.phrase ?? '');

	onMount(() => {
		const t = setInterval(() => document.visibilityState === 'visible' && invalidateAll(), 30_000);
		return () => clearInterval(t);
	});

	// Every branch is read through the same currency, so totals add up honestly.
	const currency = $derived(mainCurrency(data.reports.flatMap((r) => r.feed?.orders ?? [])));
	const whole = $derived(moneyWhole(currency));
	const short = $derived(shortMoney(currency));
	const branches = $derived(
		data.reports.map((r) => {
			if (!r.feed) return { ...r, feed: null, v: null };
			const feed = { ...r.feed, orders: r.feed.orders.filter((o) => o.currency === currency) };
			return { ...r, feed, v: buildView(feed, period, now) };
		})
	);
	const live = $derived(branches.filter((b) => b.v));
	const chain = $derived(live.length ? buildView(mergeFeeds(live.map((b) => ({ id: b.id, name: b.name, feed: b.feed! }))), period, now) : null);

	type Sort = 'sales' | 'orders' | 'growth';
	let sort = $state<Sort>('sales');
	const ranked = $derived(
		[...live].sort((a, b) => {
			const va = sort === 'sales' ? a.v!.k.revenue : sort === 'orders' ? a.v!.k.orders : (a.v!.change.revenue ?? -999);
			const vb = sort === 'sales' ? b.v!.k.revenue : sort === 'orders' ? b.v!.k.orders : (b.v!.change.revenue ?? -999);
			return vb - va;
		})
	);
	const best = $derived([...live].sort((a, b) => b.v!.k.revenue - a.v!.k.revenue)[0] ?? null);
	const maxRev = $derived(Math.max(1, ...live.map((b) => b.v!.k.revenue)));
	const stockAlerts = $derived(live.reduce((n, b) => n + b.v!.stock.out + b.v!.stock.low, 0));
	const quiet = $derived(branches.filter((b) => !b.v));

	const counters = $derived(chain ? counterRows(chain.orders) : []);
	const counterTotal = $derived(live.reduce((n, b) => n + new Set(b.v!.orders.map((o) => o.terminalId).filter(Boolean)).size, 0));
	const showCounters = $derived(chain ? hasCounters(chain.orders) : false);

	// Which products are short, and in which branches.
	const shortage = $derived.by(() => {
		const m = new Map<string, { name: string; out: string[]; low: string[] }>();
		for (const b of live) for (const r of b.v!.stock.rows) {
			if (r.state === 'ok') continue;
			const x = m.get(r.sku) ?? { name: r.name, out: [], low: [] };
			(r.state === 'out' ? x.out : x.low).push(b.name);
			m.set(r.sku, x);
		}
		return [...m.values()].sort((a, b) => b.out.length * 2 + b.low.length - (a.out.length * 2 + a.low.length)).slice(0, 8);
	});

	const matrix = $derived.by(() => {
		const byProduct = new Map<string, { units: number; revenue: number; per: Map<string, number> }>();
		for (const b of live) for (const g of b.v!.groups) {
			const x = byProduct.get(g.product) ?? { units: 0, revenue: 0, per: new Map() };
			x.units += g.units; x.revenue += g.revenue; x.per.set(b.id, g.units);
			byProduct.set(g.product, x);
		}
		return [...byProduct.entries()].map(([product, x]) => ({ product, ...x })).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
	});
	const peak = $derived(chain?.hours.reduce((b, h) => (h.orders > b.orders ? h : b), chain.hours[0]));
	const firstHour = $derived(chain ? chain.hours.findIndex((h) => h.orders > 0) : -1);
	const lastHour = $derived(chain ? chain.hours.findLastIndex((h) => h.orders > 0) : -1);
	const growthLabel = (g: number | null) => (g === null ? '' : `${g >= 0 ? '▲' : '▼'} ${Math.abs(g).toFixed(Math.abs(g) < 10 ? 1 : 0)}%`);
</script>

<svelte:head><title>Overview · Portal</title></svelte:head>

<header class="enter" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px">
	<div><h2>{data.businessName || 'Your business'}</h2><p class="hint">All branches · {plural(data.reports.length, 'branch')}</p></div>
	{#if !data.failure && !data.needsMfa}<PeriodPicker />{/if}
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}
{#if data.needsMfa}
	<section class="card enter">
		<h3>Sign in with your authenticator</h3>
		<p class="muted">Branch numbers are only shown to owners who signed in with their authenticator code.</p>
		<a class="btn primary" href="/account">Finish account setup</a>
	</section>
{:else if !data.failure && data.reports.length === 0}
	<section class="card enter"><h3>No branches yet</h3><p class="muted">Add a branch and link its tills to see numbers here.</p><a class="btn primary" href="/create-storefront">Add a branch</a></section>
{:else if !data.failure && chain}
	{#if quiet.length}
		<p class="banner" role="status">{quiet.map((b) => b.name).join(', ')} {quiet.length === 1 ? 'is' : 'are'} not reporting right now, so the totals leave {quiet.length === 1 ? 'it' : 'them'} out.</p>
	{/if}

	<p class="story enter">
		{phrase[0].toUpperCase() + phrase.slice(1)}, <b>{plural(live.length, 'branch')}</b> took <b>{whole(chain.k.revenue)}</b> from <b>{plural(chain.k.orders, 'order')}</b>{#if best && live.length > 1}. Strongest: <b>{best.name}</b> with {whole(best.v!.k.revenue)} ({pct(chain.k.revenue ? best.v!.k.revenue / chain.k.revenue : 0)}){/if}{#if peak?.orders}. The chain is busiest at <b>{hourName(peak.hour)}</b>{/if}.
	</p>

	<div class="kpis">
		<Kpi label="Sales, all branches" value={chain.k.revenue} format={whole} change={chain.change.revenue} spark={chain.days.map((d) => d.revenue)} />
		<Kpi label="Orders" value={chain.k.orders} format={num} change={chain.change.orders} />
		<Kpi label="Average basket" value={chain.k.average} format={whole} change={chain.change.average} />
		<Kpi label="Items sold" value={chain.k.units} format={num} change={chain.change.units} />
	</div>
	<div class="kpis">
		<Kpi label="Branches reporting" value={live.length} format={num} hint="of {data.reports.length}" tone={quiet.length ? 'warn' : 'ok'} />
		{#if showCounters}<Kpi label="Counters trading" value={counterTotal} format={num} hint="across the chain" />{/if}
		<Kpi label="Stock needing action" value={stockAlerts} format={num} tone={stockAlerts ? 'warn' : 'ok'} hint="products out or low, summed over branches" />
		{#if data.canMoney && chain.hasExpenses}<Kpi label="Spent" value={chain.expenses.total} format={whole} tone="warn" />{/if}
		{#if data.canMoney && chain.treasury}<Kpi label="Money on hand" value={chain.treasury.balance} format={whole} />{/if}
	</div>

	<section class="card rep-card enter" style="--i: 1">
		<header>
			<h3>Branch league</h3>
			<div class="chips" role="group" aria-label="Rank by">
				<button class="chip-btn" type="button" aria-pressed={sort === 'sales'} onclick={() => (sort = 'sales')}>Sales</button>
				<button class="chip-btn" type="button" aria-pressed={sort === 'orders'} onclick={() => (sort = 'orders')}>Orders</button>
				<button class="chip-btn" type="button" aria-pressed={sort === 'growth'} onclick={() => (sort = 'growth')}>Growth</button>
			</div>
		</header>
		<ol class="league">
			{#each ranked as b, i (b.id)}
				{@const alerts = b.v!.stock.out + b.v!.stock.low}
				<li style="--d:{i * 60}ms">
					<a href="/shops/{b.id}/overview">
						<span class="rk">{i + 1}</span>
						<b class="av" aria-hidden="true">{initials(b.name)}</b>
						<span class="who">
							<strong>{b.name}</strong>
							<span class="bar"><i style="width:{(b.v!.k.revenue / maxRev) * 100}%"></i></span>
							<small>{plural(b.v!.k.orders, 'order')} · avg {whole(b.v!.k.average)}{#if b.v!.cov.last} · last sale {new Date(b.v!.cov.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{/if}</small>
						</span>
						<span class="fig"><b>{whole(b.v!.k.revenue)}</b>
							{#if b.v!.change.revenue !== null}<em class:up={b.v!.change.revenue >= 0} class:down={b.v!.change.revenue < 0}>{growthLabel(b.v!.change.revenue)}</em>{/if}
							{#if alerts}<span class="pill warn">{alerts} to restock</span>{/if}
						</span>
					</a>
				</li>
			{/each}
			{#each quiet as b (b.id)}
				<li class="off"><a href="/shops/{b.id}"><span class="rk">–</span><b class="av" aria-hidden="true">{initials(b.name)}</b><span class="who"><strong>{b.name}</strong><small>Not reporting right now</small></span></a></li>
			{/each}
		</ol>
	</section>

	{#if chain.k.orders === 0}
		<section class="card empty-hint enter"><h3>No sales in this period</h3><p>Try a longer period.</p></section>
	{:else}
		<section class="card rep-card enter" style="--i: 2">
			<header><h3>Chain sales over time</h3><p>All branches together, one point per day.</p></header>
			<AreaChart points={chain.days.map((d) => ({ label: dayLabel(d.day), value: d.revenue, note: plural(d.orders, 'order') }))} format={whole} title="Sales by day, all branches" />
		</section>

		<div class="pair">
			<section class="card rep-card enter" style="--i: 3">
				<header><h3>When the chain is busy</h3><p>Orders by hour, all branches.</p></header>
				<BarChart bars={firstHour < 0 ? [] : chain.hours.slice(firstHour, lastHour + 1).map((h) => ({ label: hourShort(h.hour), value: h.orders, note: whole(h.revenue) }))} format={(n) => plural(n, 'order')} title="Orders by hour" every={2} />
			</section>
			<section class="card rep-card enter" style="--i: 4">
				<header><h3>How customers pay</h3></header>
				<Donut title="Payment methods" slices={chain.payments.map((p) => ({ ...p, display: short(p.value) }))} center={short(chain.k.revenue)} caption="total" />
			</section>
		</div>

		<section class="card rep-card enter" style="--i: 5">
			<header><h3>Busy times, week by week</h3><p>Darker is busier. Use it to plan staff across branches.</p></header>
			<Heatmap cells={chain.heat.cells} max={chain.heat.max} title="Chain orders by weekday and hour" />
		</section>

		{#if showCounters}
			<section class="card rep-card enter" style="--i: 6">
				<header><h3>Busiest counters</h3><p>Every till in every branch, ranked by sales.</p></header>
				<HBars rows={counters.slice(0, 8).map((c) => ({ label: c.name, value: c.revenue, display: whole(c.revenue), sub: `${plural(c.orders, 'order')} · avg ${whole(c.average)}${c.peakHour !== null ? ` · peaks ${hourName(c.peakHour)}` : ''}` }))} />
			</section>
		{/if}

		<div class="pair">
			<section class="card rep-card enter" style="--i: 7">
				<header><h3>Best sellers</h3><p>Across all branches, by sales value.</p></header>
				{#if chain.hasLines}
					<HBars rows={chain.groups.slice(0, 6).map((g) => ({ label: g.product, value: g.revenue, display: whole(g.revenue), sub: `${plural(g.units, 'unit')} sold` }))} />
				{:else}<p class="muted">Product results appear once the tills send the items of each sale.</p>{/if}
			</section>
			<section class="card rep-card enter" style="--i: 8">
				<header><h3>Sales by category</h3></header>
				{#if chain.hasLines}
					<Donut title="Sales by category" slices={chain.categories.map((c) => ({ ...c, display: short(c.value) }))} center={String(chain.categories.length)} caption="categories" />
				{:else}<p class="muted">Needs the items of each sale.</p>{/if}
			</section>
		</div>

		<section class="card rep-card enter" style="--i: 9">
			<header><h3>Who sells what</h3><p>Units sold of the best products, branch by branch. The leader in each row is highlighted.</p></header>
			{#if matrix.length === 0}
				<p class="muted">Product results appear once the tills send the items of each sale.</p>
			{:else}
				<div class="scroll">
					<table class="matrix">
						<thead><tr><th scope="col">Product</th>{#each live as b (b.id)}<th scope="col" class="n"><a href="/shops/{b.id}/products">{b.name}</a></th>{/each}<th scope="col" class="n">Total</th></tr></thead>
						<tbody>
							{#each matrix as m (m.product)}
								{@const top = Math.max(...m.per.values())}
								<tr>
									<th scope="row">{m.product}</th>
									{#each live as b (b.id)}<td class="n" class:best={(m.per.get(b.id) ?? 0) === top && live.length > 1}>{m.per.get(b.id) ? num(m.per.get(b.id)!) : '–'}</td>{/each}
									<td class="n"><b>{num(m.units)}</b></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	{/if}

	<section class="card rep-card enter" style="--i: 10">
		<header><h3>Stock watch</h3><p>Products that are out or low, and where.</p></header>
		{#if shortage.length === 0}
			<p class="muted">Every branch is well stocked.</p>
		{:else}
			<ul class="rows">
				{#each shortage as s (s.name)}
					<li>
						<div class="txt"><b>{s.name}</b><span>{#if s.out.length}Out in {s.out.join(', ')}{/if}{#if s.out.length && s.low.length} · {/if}{#if s.low.length}Low in {s.low.join(', ')}{/if}</span></div>
						<span class="pill {s.out.length ? 'bad' : 'warn'}">{s.out.length ? `${s.out.length} out` : `${s.low.length} low`}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	{#if data.canMoney && chain.treasury}
		<section class="card rep-card enter" style="--i: 11">
			<header><h3>Cash by branch</h3><p>Money on hand in each branch's accounts.</p></header>
			<HBars rows={live.filter((b) => b.v!.treasury).map((b) => ({ label: b.name, value: b.v!.treasury!.balance, display: whole(b.v!.treasury!.balance) })).sort((a, b) => b.value - a.value)} />
		</section>
	{/if}

	<p class="note">Based on {plural(chain.cov.count, 'synced order')} from {plural(live.length, 'branch')}. The tills send their most recent sales, so very long periods may cover less than they say.</p>
{/if}

<style>
	.league { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
	.league li { animation: fade-up 0.4s var(--ease) both; animation-delay: var(--d); }
	.league a { display: flex; align-items: center; gap: 12px; padding: 12px 10px; border-radius: 14px; color: var(--text); text-decoration: none; transition: background 0.15s; }
	.league a:hover { background: var(--alt); }
	.rk { width: 1.4rem; text-align: center; font-weight: 800; color: var(--muted); font-variant-numeric: tabular-nums; flex: none; }
	li:nth-child(1) .rk { color: var(--primary); }
	.av { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 11px; background: var(--primary-tint); color: var(--primary); font-size: 0.82rem; font-weight: 800; }
	.who { display: grid; gap: 4px; min-width: 0; flex: 1; }
	.who strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.who small { color: var(--muted); font-size: 0.76rem; }
	.bar { height: 6px; border-radius: 99px; background: var(--alt); overflow: hidden; }
	.bar i { display: block; height: 100%; border-radius: 99px; background: var(--c1); transform-origin: left; animation: fill 0.9s var(--ease) both; }
	.fig { display: grid; justify-items: end; gap: 3px; flex: none; text-align: right; }
	.fig b { font-variant-numeric: tabular-nums; }
	.fig em { font-style: normal; font-size: 0.76rem; font-weight: 700; color: var(--muted); }
	.fig em.up { color: var(--success); }
	.fig em.down { color: var(--danger); }
	.off { opacity: 0.6; }
	@keyframes fill { from { transform: scaleX(0); } }
	.scroll { overflow-x: auto; margin: 0 -8px; padding: 0 8px; }
	.matrix { border-collapse: collapse; width: 100%; font-size: 0.88rem; }
	.matrix th, .matrix td { padding: 10px 12px; border-top: 1px solid var(--border-subtle); text-align: left; white-space: nowrap; }
	.matrix thead th { border-top: 0; color: var(--muted); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; }
	.matrix thead a { color: inherit; text-decoration: none; }
	.matrix thead a:hover { color: var(--primary); }
	.matrix .n { text-align: right; font-variant-numeric: tabular-nums; }
	.matrix tbody th { font-weight: 600; white-space: normal; min-width: 9rem; }
	.matrix .best { color: var(--primary); font-weight: 800; }
</style>
