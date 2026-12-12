<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		tone = 'neutral',
		pulse = false,
		children
	}: { tone?: 'ok' | 'warn' | 'bad' | 'neutral'; pulse?: boolean; children: Snippet } = $props();
</script>

<span class="badge" class:ok={tone === 'ok'} class:warn={tone === 'warn'} class:bad={tone === 'bad'} class:pulse>
	<i class="dot"></i>{@render children()}
</span>

<style>
	.pulse .dot {
		animation: pulse-ring 1.8s ease-out infinite;
	}
</style>
