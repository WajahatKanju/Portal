<script lang="ts">
	import { loopWhileVisible, sliceAt } from './motion';
	import { trials } from './trials';

	let index = $state(0);
	let chosen = $state(false);
	const trial = $derived(trials[index]);
	const lane = (n: number, count: number) => 110 + (n - (count - 1) / 2) * 36;
	function play(progress: number) {
		if (!chosen) index = sliceAt(progress, trials.length);
	}
</script>

<div class="trials" use:loopWhileVisible={{ seconds: trials.length * 5, onProgress: play }}>
	<div class="picks" role="group" aria-label="Pick a trial">
		{#each trials as t, n (t.name)}
			<button type="button" aria-pressed={n === index} onclick={() => { index = n; chosen = true; }}>{t.name}</button>
		{/each}
	</div>
	<p class="attack">{trial.attack}</p>
	{#key index}
		<svg viewBox="0 0 360 220" aria-hidden="true">
			{#each { length: trial.inputs } as _, n (n)}
				<circle class="in" r="11" cx="30" cy={lane(n, trial.inputs)} style="--dy: {110 - lane(n, trial.inputs)}px; --d: {n * 0.25}s" />
			{/each}
			<path class="shield" d="M180 45l52 20v45c0 35-24 55-52 68-28-13-52-33-52-68V65Z" />
			<path class="tick" d="M157 110l16 17 31-34" pathLength="1" />
			{#each { length: trial.results } as _, n (n)}
				<circle class="out" r="11" cx="180" cy="110" style="--dy: {lane(n, trial.results) - 110}px; --d: {1.6 + n * 0.15}s" />
			{/each}
			{#if trial.results === 0}<path class="back" d="M140 195C100 210 60 195 40 160m0 0l-2 20m2-20l19 6" />{/if}
		</svg>
	{/key}
	<p class="outcome">✓ {trial.outcome}</p>
</div>

<style>
	.trials { width: min(680px, 100%); display: grid; gap: 12px; justify-items: center; text-align: center; }
	.picks { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
	button { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--border); background: var(--tile); color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
	button[aria-pressed='true'] { background: var(--primary); color: var(--on-primary); }
	p { margin: 0; font-weight: 800; font-size: 1.2rem; }
	.outcome { color: var(--success); }
	svg { width: min(520px, 100%); height: auto; }
	.in { fill: var(--warning); animation: enter 1.2s var(--d) ease-in both; }
	.out { fill: var(--success); animation: leave 1s var(--d) ease-out both; }
	.shield { fill: var(--tile); stroke: var(--border-gold); stroke-width: 3; }
	.tick { fill: none; stroke: var(--success); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; animation: draw 0.6s 1.4s both; }
	.back { fill: none; stroke: var(--warning); stroke-width: 4; stroke-linecap: round; animation: appear 0.6s 1.8s both; }
	@keyframes enter { from { opacity: 0; } 20% { opacity: 1; } to { translate: 135px var(--dy); opacity: 0; } }
	@keyframes leave { from { opacity: 0; } 30% { opacity: 1; } to { translate: 140px var(--dy); } }
	@keyframes draw { from { stroke-dashoffset: 1; } }
	@keyframes appear { from { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { .in { display: none; } .out { animation: none; translate: 140px var(--dy); } .tick, .back { animation: none; } }
</style>
