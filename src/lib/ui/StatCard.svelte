<script lang="ts">
	let {
		label,
		value,
		hint,
		loading = false
	}: { label: string; value: string | number; hint?: string; loading?: boolean } = $props();
</script>

<div class="stat">
	<span class="label">{label}</span>
	{#if loading}
		<span class="skeleton" style="height: 1.9rem; width: 7ch" aria-hidden="true"></span>
	{:else}
		<strong class="value">{value}</strong>
	{/if}
	{#if hint}<span class="hint">{hint}</span>{/if}
</div>

<style>
	.stat {
		display: grid;
		gap: 4px;
		padding: 16px 18px;
		border-radius: var(--r-control);
		background: var(--alt);
		border: 1px solid var(--border-subtle);
		min-width: 0;
	}
	.label {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.value {
		font-size: 1.6rem;
		line-height: 1.2;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
</style>
