<script module lang="ts">
	export interface Bar { label: string; value: number; note?: string }
</script>

<script lang="ts">
	import './charts.css';

	let {
		bars,
		format,
		title,
		/** Show an axis label under every nth bar. */
		every = 1,
		color = 'var(--c1)'
	}: { bars: Bar[]; format: (n: number) => string; title: string; every?: number; color?: string } = $props();

	const max = $derived(Math.max(1, ...bars.map((b) => b.value)));
	const peak = $derived(bars.reduce((best, b, i) => (b.value > (bars[best]?.value ?? -1) ? i : best), 0));
	let active = $state<number | null>(null);
	const shown = $derived(active ?? (bars.some((b) => b.value > 0) ? peak : null));
</script>

<figure class="bars">
	<div class="readout" aria-live="polite">
		{#if shown !== null}
			<b>{format(bars[shown].value)}</b><span>{bars[shown].label}{bars[shown].note ? ` · ${bars[shown].note}` : ''}{active === null ? ' · busiest' : ''}</span>
		{:else}
			<span>No data yet</span>
		{/if}
	</div>
	<div class="plot" role="img" aria-label="{title}. Busiest: {bars[peak]?.label ?? 'none'}.">
		{#each bars as b, i (i)}
			<button
				type="button"
				class="col"
				class:on={shown === i}
				aria-label="{b.label}: {format(b.value)}"
				onpointerenter={() => (active = i)}
				onfocus={() => (active = i)}
				onclick={() => (active = i)}
				onpointerleave={() => (active = null)}
				onblur={() => (active = null)}
			>
				<i style="height:{Math.max(b.value > 0 ? 3 : 0, (b.value / max) * 100)}%; background:{color}; --d:{Math.min(i * 18, 500)}ms"></i>
			</button>
		{/each}
	</div>
	<div class="ticks" style="--n:{bars.length}">
		{#each bars as b, i (i)}<span>{i % every === 0 ? b.label : ''}</span>{/each}
	</div>
</figure>

<style>
	.bars { display: grid; gap: 6px; margin: 0; }
	.plot { display: flex; align-items: stretch; gap: 3px; height: 150px; }
	.col {
		flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; display: flex; align-items: flex-end;
		cursor: pointer; border-radius: 4px 4px 0 0;
	}
	.col i {
		display: block; width: 100%; border-radius: 4px 4px 0 0; opacity: 0.45; transform-origin: bottom;
		animation: grow 0.7s var(--ease) both; animation-delay: var(--d); transition: opacity 0.15s;
	}
	.col.on i, .col:hover i { opacity: 1; }
	.col:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
	.ticks { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 3px; color: var(--muted); font-size: 0.68rem; text-align: center; font-variant-numeric: tabular-nums; }
	.ticks span { overflow: visible; white-space: nowrap; }
	@keyframes grow { from { transform: scaleY(0); } }
</style>
