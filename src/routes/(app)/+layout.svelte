<script lang="ts">
	import type { Snippet } from 'svelte';
	import SyncBadge from '../../lib/ui/SyncBadge.svelte';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<!-- A developer aid: shop people never see it. -->
{#if import.meta.env.DEV}
	<footer class="app-status"><SyncBadge /></footer>
{/if}

<style>
	.app-status {
		display: flex;
		justify-content: flex-end;
	}
</style>
