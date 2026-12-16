<script module lang="ts">
	export interface AreaPoint { label: string; value: number; note?: string }
</script>

<script lang="ts">
	import './charts.css';

	let {
		points,
		format,
		title,
		color = 'var(--c1)'
	}: { points: AreaPoint[]; format: (n: number) => string; title: string; color?: string } = $props();

	const W = 600;
	const H = 180;
	const PAD = 8;
	const max = $derived(Math.max(1, ...points.map((p) => p.value)));
	const xy = $derived(
		points.map((p, i) => ({
			x: points.length > 1 ? (i / (points.length - 1)) * W : W / 2,
			y: H - PAD - (p.value / max) * (H - PAD * 2)
		}))
	);
	// Smooth the line with a monotone-ish curve: midpoints as control points.
	const line = $derived(
		xy.length === 0
			? ''
			: xy.reduce((d, p, i, a) => {
					if (i === 0) return `M${p.x},${p.y}`;
					const q = a[i - 1];
					const mx = (q.x + p.x) / 2;
					return `${d} C${mx},${q.y} ${mx},${p.y} ${p.x},${p.y}`;
				}, '')
	);
	const area = $derived(xy.length ? `${line} L${xy[xy.length - 1].x},${H} L${xy[0].x},${H} Z` : '');
	let active = $state<number | null>(null);
	const shown = $derived(active ?? (points.length ? points.length - 1 : null));
	const uid = $props.id();

	function pick(e: PointerEvent) {
		const r = (e.currentTarget as SVGElement).getBoundingClientRect();
		if (!points.length || r.width === 0) return;
		const t = (e.clientX - r.left) / r.width;
		active = Math.max(0, Math.min(points.length - 1, Math.round(t * (points.length - 1))));
	}
	const total = $derived(points.reduce((s, p) => s + p.value, 0));
</script>

<figure class="area">
	<div class="readout" aria-live="polite">
		{#if shown !== null}
			<b>{format(points[shown].value)}</b><span>{points[shown].label}{points[shown].note ? ` · ${points[shown].note}` : ''}</span>
		{:else}
			<span>No data yet</span>
		{/if}
	</div>
	<div class="wrap">
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<svg
		viewBox="0 0 {W} {H}"
		preserveAspectRatio="none"
		role="img"
		aria-label="{title}. Total {format(total)} over {points.length} points."
		onpointermove={pick}
		onpointerdown={pick}
		onpointerleave={() => (active = null)}
	>
		<defs>
			<linearGradient id="g{uid}" x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stop-color={color} stop-opacity="0.38" />
				<stop offset="1" stop-color={color} stop-opacity="0" />
			</linearGradient>
		</defs>
		{#each [0.25, 0.5, 0.75] as g (g)}
			<line x1="0" x2={W} y1={H * g} y2={H * g} class="grid" />
		{/each}
		{#if points.length}
			<path d={area} fill="url(#g{uid})" class="fill" />
			<path d={line} fill="none" stroke={color} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" class="stroke" />
			{#if shown !== null}
				<line x1={xy[shown].x} x2={xy[shown].x} y1="0" y2={H} class="cursor" vector-effect="non-scaling-stroke" />
			{/if}
		{/if}
	</svg>
	{#if shown !== null}
		<span class="dot" style="left:{(xy[shown].x / W) * 100}%; top:{(xy[shown].y / H) * 100}%; background:{color}"></span>
	{/if}
	</div>
	{#if points.length > 1}
		<div class="axis"><span>{points[0].label}</span><span>{points[Math.floor((points.length - 1) / 2)].label}</span><span>{points[points.length - 1].label}</span></div>
	{/if}
</figure>

<style>
	.wrap { position: relative; }
	.area { display: grid; gap: 8px; margin: 0; }
	svg { width: 100%; height: 180px; display: block; touch-action: pan-y; cursor: crosshair; overflow: visible; }
	.grid { stroke: var(--border-subtle); stroke-width: 1; vector-effect: non-scaling-stroke; stroke-dasharray: 3 5; }
	.cursor { stroke: var(--border); stroke-width: 1; }
	.stroke, .fill { animation: reveal 1.1s var(--ease) 0.1s both; }
	@keyframes reveal { from { clip-path: inset(-4px 100% -4px 0); } to { clip-path: inset(-4px -4px -4px 0); } }
	.dot {
		position: absolute; width: 12px; height: 12px; border-radius: 50%; translate: -50% -50%;
		border: 3px solid var(--card); pointer-events: none;
		box-shadow: 0 0 0 4px var(--glow); transition: left 0.08s linear, top 0.08s linear;
	}
</style>
