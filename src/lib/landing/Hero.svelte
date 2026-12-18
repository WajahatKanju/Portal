<script lang="ts">
	import { appPath } from '../paths';
	import { jelly } from '../ui/jelly';
	import { parallax } from '../ui/parallax';
	import { stock, week, shops, accounts, paid } from './data';

	type Row = [string, string];
	const views = [
		{
			id: 'sales', name: 'Sales', label: 'Sales today, Main Bazaar Shop', total: 48250, prefix: 'Rs ',
			bars: week.map((w) => ({ label: w.d, pct: w.v })),
			rows: shops.map((s): Row => [s.name, s.sales])
		},
		{
			id: 'stock', name: 'Stock', label: 'Products running low', total: stock.filter((s) => s.low).length, prefix: '',
			bars: stock.map((s) => ({ label: s.name, pct: s.pct })),
			rows: [...stock.filter((s) => s.low).map((s): Row => [s.name, 'Reorder soon']), ['Rice', 'Well stocked'] as Row]
		},
		{
			id: 'money', name: 'Money', label: 'Money on hand', total: accounts.reduce((sum, a) => sum + a.amount, 0), prefix: 'Rs ',
			bars: paid.map((p) => ({ label: p.how, pct: p.pct })),
			rows: accounts.map((a): Row => [a.name, `Rs ${a.amount.toLocaleString('en-US')}`])
		}
	];
	let viewId = $state('sales');
	const view = $derived(views.find((v) => v.id === viewId) ?? views[0]);
</script>

<section class="band hero">
	<h1 class="fx jelly-hold" use:jelly={{ intro: true }} use:parallax={{ speed: 0.03, page: true }}>Your whole shop,<br /><em>in your pocket.</em></h1>
	<p class="lead enter fx" style="--i: 1" use:parallax={{ speed: 0.05, page: true }}>
		See today’s sales, what is running low and who ordered what, from your phone, wherever you are.
		No spreadsheets. No adding up at night.
	</p>
	<div class="actions enter fx" style="--i: 2" use:parallax={{ speed: 0.07, page: true }}>
		<a class="btn primary pill" href={appPath('/register')}>Create your account</a>
		<a class="btn pill" href={appPath('/login')}>Sign in</a>
		<a class="btn pill" href={appPath('/download')}>Download for Windows · Free</a>
	</div>
	<p class="note enter fx" style="--i: 3" use:parallax={{ speed: 0.08, page: true }}>The PC version is completely free to download. Keeps working even without internet.</p>

	<div class="device enter fx" style="--i: 4" use:parallax={{ speed: 0.09, page: true }}>
		<div class="screen">
			<div class="switch" role="group" aria-label="Preview of your dashboard">
				{#each views as v (v.id)}
					<button type="button" aria-pressed={viewId === v.id} onclick={() => (viewId = v.id)}>{v.name}</button>
				{/each}
			</div>
			<span class="caption" aria-live="polite">{view.label}</span>
			<strong class="total">{view.prefix}{view.total.toLocaleString('en-US')}</strong>
			<div class="chart" aria-hidden="true">
				{#each view.bars as bar, n (n)}
					<div><i style="height: {bar.pct}%"></i><span>{bar.label}</span></div>
				{/each}
			</div>
			<dl class="tiles">
				{#each view.rows as [name, value] (name)}
					<div><dt>{name}</dt><dd>{value}</dd></div>
				{/each}
			</dl>
		</div>
	</div>
	<p class="note fx" use:parallax={{ speed: 0.09, page: true }}>Sample numbers for illustration</p>
</section>

<style>
	.hero { gap: 28px; text-align: center; background: radial-gradient(ellipse 60% 40% at 50% 76%, var(--primary-tint), var(--page)); overflow: clip; }
	h1 { font-size: clamp(2.4rem, 9vw, 6.5rem); font-weight: 800; letter-spacing: -0.04em; line-height: 1.02; text-wrap: balance; }
	h1 em { font-style: normal; color: var(--primary); }
	.lead { max-width: 56ch; font-size: clamp(1.05rem, 2vw, 1.4rem); line-height: 1.5; color: var(--muted); }
	.fx { translate: 0 var(--py, 0px); }
	.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
	@media (max-width: 420px) {
		.actions { width: 100%; flex-direction: column; }
		.actions :global(.btn.pill) { width: 100%; }
	}

	.device { width: min(1040px, 100%); margin-top: 40px; padding: 10px; border-radius: 30px; background: linear-gradient(160deg, var(--border-gold), var(--border) 30%, var(--border) 70%, var(--border-gold)); box-shadow: 0 60px 140px var(--glow); }
	.screen { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; padding: clamp(16px, 3vw, 40px); border-radius: 21px; background: var(--tile); text-align: left; }
	.switch { justify-self: end; display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--alt); max-width: 100%; }
	.switch button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: transparent; color: var(--text); font: inherit; font-size: 0.9rem; font-weight: 700; cursor: pointer; transition: background 0.25s var(--ease), color 0.25s var(--ease), scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
	.switch button[aria-pressed='true'] { background: var(--primary); color: var(--on-primary); }
	.switch button:active { scale: 0.92; }
	@media (max-width: 480px) {
		.switch { justify-self: stretch; }
		.switch button { flex: 1; padding: 0 8px; }
	}
	.caption { color: var(--muted); }
	.total { font-size: clamp(2.4rem, 7vw, 5.25rem); line-height: 1; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; margin: 0; }
	.tiles div { padding: 16px 20px; border-radius: 16px; background: var(--alt); }
	.tiles dt { font-size: 0.85rem; color: var(--muted); }
	.tiles dd { margin: 0; font-size: 1.2rem; font-weight: 700; }
</style>
