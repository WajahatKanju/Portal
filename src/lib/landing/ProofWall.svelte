<script lang="ts">
	import results from './proof-results.json';
	import { reveal } from '../ui/reveal';

	type Speed = { p95Ms: number; ordersPerSecond: number; machine: string };
	const speed = results.speed as Speed | null;
	const total = results.passed + results.failed + results.skipped;

	// Keep the picture under about 1,500 squares however many checks there are.
	const per = total <= 1500 ? 1 : Math.ceil(total / 1500 / 10) * 10;
	const columns = 60;
	const squares = (kind: string, n: number) => Array(Math.ceil(n / per)).fill(kind);
	const kinds = [...squares('failed', results.failed), ...squares('passed', results.passed), ...squares('skipped', results.skipped)];
	const rows = Math.ceil(kinds.length / columns);
	// One animated group per column (60 animations, not thousands of them).
	const cols = Array.from({ length: columns }, (_, c) => kinds.map((kind, n) => ({ kind, n })).filter((s) => s.n % columns === c));
	const big = [
		{ n: results.passed, label: 'checks passed' },
		{ n: results.failed, label: 'failed' },
		{ n: results.races, label: 'clashes found between tasks running together' }
	];
	const fmt = (n: number) => n.toLocaleString('en-US');
</script>

<div class="wall" use:reveal>
	<div class="figures">
		{#each big as b (b.label)}<p><strong>{fmt(b.n)}</strong><span>{b.label}</span></p>{/each}
	</div>
	<svg viewBox="0 0 {columns * 10} {Math.max(rows, 1) * 10}" role="img" aria-label="{fmt(results.passed)} checks passed, {fmt(results.failed)} failed, {fmt(results.skipped)} not run.">
		{#each cols as col, c (c)}
			<g class="col" style="--d: {c * 25}ms">
				{#each col as s (s.n)}
					<rect class={s.kind} x={c * 10} y={Math.floor(s.n / columns) * 10} width="7.5" height="7.5" rx="1.5" />
				{/each}
			</g>
		{/each}
	</svg>
	<p class="note">{per === 1 ? 'One square is one check.' : `One square is up to ${per} checks.`} {fmt(results.skipped)} grey checks were not run this time. Measured {results.measuredOn}.</p>

	{#if speed}
		<div class="figures speed">
			<p><strong>{speed.p95Ms} ms</strong><span>95 of every 100 sales finish within this</span></p>
			<p><strong>{fmt(speed.ordersPerSecond)}</strong><span>orders every second</span></p>
		</div>
		<p class="note">Measured on {speed.machine}.</p>
	{/if}
</div>

<style>
	.wall { width: min(1080px, 100%); display: grid; gap: 22px; text-align: center; }
	.figures { display: flex; flex-wrap: wrap; justify-content: center; gap: 24px 64px; }
	p { margin: 0; }
	.figures p { display: grid; justify-items: center; max-width: 18ch; }
	strong { font-size: clamp(2.6rem, 8vw, 5.5rem); line-height: 1.05; letter-spacing: -0.04em; color: var(--success); font-variant-numeric: tabular-nums; }
	.speed strong { color: var(--primary); }
	span, .note { color: var(--muted); }
	.note { font-size: 0.85rem; }
	svg { width: 100%; height: auto; }
	.col { animation: wave 6s ease-in-out var(--d) infinite; }
	.passed { fill: var(--success); }
	.failed { fill: var(--danger); }
	.skipped { fill: var(--border); }
	@keyframes wave { 0%, 20%, 100% { opacity: 0.7; } 10% { opacity: 1; } }
	@media (prefers-reduced-motion: reduce) { .col { animation: none; } }
</style>
