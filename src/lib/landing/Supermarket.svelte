<script lang="ts">
	import { appPath } from '../paths';
	import { reveal } from '../ui/reveal';
	import capacity from './capacity.json';
	import results from './proof-results.json';

	// Numbers appear only after a load test has measured them (capacity.json).
	const strengths = capacity.measured
		? [
				{ big: String(capacity.counters), small: 'counters selling together' },
				{ big: capacity.ordersPerDay.toLocaleString('en-US'), small: 'orders in one day' },
				{ big: `${capacity.secondsPerSale} sec`, small: 'or less to save a sale' }
			]
		: [
				{ big: 'Many counters', small: 'selling together, always in step' },
				{ big: 'No internet?', small: 'the shop keeps selling' },
				{ big: 'Tapped twice?', small: 'counted once' }
			];
	const tills = 24;
</script>

<div class="market" use:reveal>
	<svg viewBox="0 0 720 270" aria-hidden="true">
		{#each { length: tills } as _, n (n)}
			{@const x = 30 + (n % 12) * 60}
			{@const y = n < 12 ? 30 : 240}
			{@const wire = `M${x} ${y} C ${x} 135, 360 ${y}, 360 135`}
			<path class="wire" d={wire} />
			<rect class="till" x={x - 20} y={y - 16} width="40" height="32" rx="8" style="animation-delay: {(n % 7) * 0.3}s" />
			<circle class="sale" r="5" style="offset-path: path('{wire}'); animation-delay: {((n * 5) % tills) * 0.12}s" />
		{/each}
		<circle class="halo" cx="360" cy="135" r="48" />
		<circle class="core" cx="360" cy="135" r="48" />
		<text x="360" y="141">Your shop</text>
	</svg>
	<ul>
		{#each strengths as s (s.small)}<li><strong>{s.big}</strong><span>{s.small}</span></li>{/each}
	</ul>
	<p><b>{results.passed.toLocaleString('en-US')}</b> checks passed, <b>{results.failed}</b> failed, on our ordering and stock engines.</p>
	<a class="cta" href={appPath('/register')}>Start with us</a>
</div>

<style>
	.market { width: min(1080px, 100%); display: grid; gap: 28px; justify-items: center; text-align: center; }
	svg { width: 100%; height: auto; }
	.wire { fill: none; stroke: var(--border-gold); opacity: 0.3; }
	.till { fill: var(--tile); stroke: var(--border-gold); stroke-width: 2; animation: busy 2.4s infinite; }
	.sale { fill: var(--primary); animation: flow 2.8s ease-in infinite both; }
	.core { fill: var(--primary); }
	.halo { fill: none; stroke: var(--primary); stroke-width: 3; transform-origin: 360px 135px; animation: halo 1.8s ease-out infinite; }
	text { text-anchor: middle; fill: var(--on-primary); font-size: 17px; font-weight: 800; }
	ul { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
	li { display: grid; gap: 6px; padding: 30px 18px; border-radius: 28px; background: var(--tile); }
	strong { font-size: clamp(2rem, 4vw, 2.8rem); line-height: 1.1; letter-spacing: -0.04em; color: var(--primary); }
	span, p { color: var(--muted); font-weight: 700; }
	p { margin: 0; }
	b { color: var(--success); }
	.cta { display: inline-flex; align-items: center; min-height: 52px; padding: 0 34px; border-radius: 999px; background: var(--primary); color: var(--on-primary); font-weight: 800; text-decoration: none; transition: translate 0.25s; }
	.cta:hover { translate: 0 -3px; }
	@keyframes busy { 12% { fill: var(--primary-tint); } }
	@keyframes flow { from { offset-distance: 0%; opacity: 0; } 15% { opacity: 1; } to { offset-distance: 100%; opacity: 0.2; } }
	@keyframes halo { from { opacity: 0.8; } to { scale: 1.7; opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .till, .halo { animation: none; } .sale, .halo { display: none; } }
</style>
