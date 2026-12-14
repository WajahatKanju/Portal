<script lang="ts">
	import results from './proof-results.json';
	import { reveal } from '../ui/reveal';

	type Speed = { p95Ms: number; ordersPerSecond: number; machine: string };
	const speed = results.speed as Speed | null;
	const total = results.passed + results.failed + results.skipped;
	const per = total > 3000 ? 10 : 1;
	const columns = 60;
	const squares = (kind: string, n: number) => Array(Math.ceil(n / per)).fill(kind);
	const kinds = [...squares('failed', results.failed), ...squares('passed', results.passed), ...squares('skipped', results.skipped)];
	const rows = Math.ceil(kinds.length / columns);
	const big = [
		{ n: results.passed, label: 'checks passed' },
		{ n: results.failed, label: 'failed' },
		{ n: results.races, label: 'clashes found between tasks running together' }
	];
</script>

<div class="wall" use:reveal>
	<div class="figures">
		{#each big as b (b.label)}<p><strong>{b.n.toLocaleString('en-US')}</strong><span>{b.label}</span></p>{/each}
	</div>
	<svg viewBox="0 0 {columns * 10} {rows * 10}" role="img" aria-label="{results.passed} checks passed, {results.failed} failed, {results.skipped} not run.">
		{#each kinds as kind, n (n)}
			<rect class={kind} x={(n % columns) * 10} y={Math.floor(n / columns) * 10} width="7.5" height="7.5" rx="1.5" style="--d: {(n % columns) * 25 + Math.floor(n / columns) * 40}ms" />
		{/each}
	</svg>
	<p class="note">{per === 1 ? 'One square is one check.' : `One square is up to ${per} checks.`} {results.skipped.toLocaleString('en-US')} grey checks were not run this time. Measured {results.measuredOn}.</p>

	{#if speed}
		<div class="figures speed">
			<p><strong>{speed.p95Ms} ms</strong><span>95 of every 100 sales finish within this</span></p>
			<p><strong>{speed.ordersPerSecond.toLocaleString('en-US')}</strong><span>orders every second</span></p>
		</div>
		<p class="note">Measured on {speed.machine}.</p>
	{/if}
</div>

<style>
	.wall { width: min(1080px, 100%); display: grid; gap: 22px; text-align: center; }
	.figures { display: flex; flex-wrap: wrap; justify-content: center; gap: 24px 64px; }
	p { margin: 0; }
	.figures p { display: grid; justify-items: center; max-width: 18ch; }
	strong { font-size: clamp(3rem, 8vw, 5.5rem); line-height: 1.05; letter-spacing: -0.04em; color: var(--success); font-variant-numeric: tabular-nums; }
	.speed strong { color: var(--primary); }
	span, .note { color: var(--muted); }
	.note { font-size: 0.85rem; }
	svg { width: 100%; height: auto; }
	rect { animation: wave 6s ease-in-out var(--d) infinite; }
	.passed { fill: var(--success); }
	.failed { fill: var(--danger); }
	.skipped { fill: var(--border); }
	@keyframes wave { 0%, 20%, 100% { opacity: 0.7; } 10% { opacity: 1; } }
	@media (prefers-reduced-motion: reduce) { rect { animation: none; } }
</style>
