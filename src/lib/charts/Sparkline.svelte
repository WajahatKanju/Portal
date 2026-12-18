<script lang="ts">
	let { values, color = 'var(--c1)' }: { values: number[]; color?: string } = $props();
	const max = $derived(Math.max(1, ...values));
	const d = $derived(
		values.length < 2 ? '' : values.map((v, i) => `${i ? 'L' : 'M'}${(i / (values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ')
	);
</script>

<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
	{#if d}<path {d} fill="none" stroke={color} stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" />{/if}
</svg>

<style>
	svg { width: 100%; height: 28px; display: block; overflow: visible; }
	svg { animation: reveal 1s var(--ease) 0.2s both; }
	@keyframes reveal { from { clip-path: inset(-4px 100% -4px 0); } to { clip-path: inset(-4px -4px -4px 0); } }
</style>
