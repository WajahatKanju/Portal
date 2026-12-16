<script lang="ts">
	import './charts.css';

	let { cells, max, title }: { cells: number[][]; max: number; title: string } = $props();
	const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
	const hourLabel = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);
	// Show only the hours the shop actually trades, so the grid stays readable on a phone.
	const hours = $derived.by(() => {
		const used = Array.from({ length: 24 }, (_, h) => cells.some((row) => row[h] > 0));
		const first = used.indexOf(true);
		const last = used.lastIndexOf(true);
		return first < 0 ? [] : Array.from({ length: last - first + 1 }, (_, i) => first + i);
	});
	let active = $state<{ d: number; h: number } | null>(null);
	const reading = $derived(active ? `${days[active.d]} ${hourLabel(active.h)}: ${cells[active.d][active.h]} orders` : 'Tap a square to read it');
</script>

<figure class="heat" role="group" aria-label={title}>
	<p class="readout" aria-live="polite"><span>{reading}</span></p>
	{#if hours.length === 0}
		<p class="muted">No dated orders yet.</p>
	{:else}
		<div class="grid" style="--cols:{hours.length}">
			<span></span>
			{#each hours as h (h)}<span class="hl">{h % 2 === 0 ? hourLabel(h) : ''}</span>{/each}
			{#each days as d, di (d)}
				<span class="dl">{d}</span>
				{#each hours as h (h)}
					<button
						type="button"
						class="cell"
						aria-label="{d} {hourLabel(h)}: {cells[di][h]} orders"
						style="--v:{max ? cells[di][h] / max : 0}; --d:{(di * hours.length + (h - hours[0])) * 4}ms"
						onpointerenter={() => (active = { d: di, h })}
						onfocus={() => (active = { d: di, h })}
						onclick={() => (active = { d: di, h })}
					></button>
				{/each}
			{/each}
		</div>
		<div class="legend"><span>Quiet</span><i></i><span>Busy</span></div>
	{/if}
</figure>

<style>
	.heat { margin: 0; display: grid; gap: 8px; }
	.grid { display: grid; grid-template-columns: 2.4rem repeat(var(--cols), minmax(0, 1fr)); gap: 3px; align-items: center; }
	.hl, .dl { font-size: 0.66rem; color: var(--muted); text-align: center; white-space: nowrap; }
	.dl { text-align: left; }
	.cell {
		aspect-ratio: 1; min-height: 14px; border: 0; padding: 0; border-radius: 4px; cursor: pointer;
		background: color-mix(in srgb, var(--primary) calc(var(--v) * 100%), var(--alt));
		animation: pop-cell 0.4s var(--ease) both; animation-delay: var(--d);
	}
	.cell:hover, .cell:focus-visible { outline: 2px solid var(--text); outline-offset: 1px; }
	.legend { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 0.72rem; justify-content: flex-end; }
	.legend i { width: 80px; height: 8px; border-radius: 4px; background: linear-gradient(90deg, var(--alt), var(--primary)); }
	@keyframes pop-cell { from { opacity: 0; transform: scale(0.4); } }
</style>
