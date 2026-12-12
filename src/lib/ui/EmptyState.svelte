<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		icon = '✦',
		children,
		action
	}: { title: string; icon?: string; children?: Snippet; action?: Snippet } = $props();
</script>

<section class="card empty enter">
	<span class="mark" aria-hidden="true">{icon}</span>
	<h3>{title}</h3>
	{#if children}<p class="muted">{@render children()}</p>{/if}
	{#if action}<div class="row">{@render action()}</div>{/if}
</section>

<style>
	.empty {
		justify-items: center;
		text-align: center;
		padding-block: 48px;
	}
	.empty p {
		max-width: 44ch;
	}
	.mark {
		color: var(--primary);
		font-size: 2.2rem;
		line-height: 1;
	}
	@media (prefers-reduced-motion: no-preference) {
		.mark {
			animation: float 3s ease-in-out infinite;
		}
	}
	@keyframes float {
		50% {
			transform: translateY(-6px) rotate(10deg);
		}
	}
</style>
