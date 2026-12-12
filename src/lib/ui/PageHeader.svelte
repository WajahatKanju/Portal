<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		subtitle,
		back,
		meta,
		actions
	}: {
		title: string;
		subtitle?: string;
		back?: { href: string; label: string };
		meta?: Snippet;
		actions?: Snippet;
	} = $props();
</script>

<header class="ph enter">
	<div class="text">
		{#if back}<a class="back" href={back.href}>← {back.label}</a>{/if}
		<h1>{title}</h1>
		{#if subtitle}<p class="muted">{subtitle}</p>{/if}
		{#if meta}<div class="row meta">{@render meta()}</div>{/if}
	</div>
	{#if actions}<div class="row actions">{@render actions()}</div>{/if}
</header>

<style>
	.ph {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
	}
	.text {
		display: grid;
		gap: var(--space-2);
		min-width: 0;
	}
	h1 {
		font-size: clamp(1.5rem, 3.2vw, 2rem);
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.back {
		width: fit-content;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--muted);
		text-decoration: none;
		transition: color var(--dur-fast);
	}
	.back:hover {
		color: var(--primary);
	}
	.meta {
		gap: var(--space-2);
	}
</style>
