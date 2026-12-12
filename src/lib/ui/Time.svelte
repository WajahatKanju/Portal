<script lang="ts">
	/**
	 * Renders a timestamp in the viewer's own time zone. The server render shows UTC
	 * so hydration matches; the browser swaps in local time right after mount.
	 */
	let { iso }: { iso: string | null } = $props();

	let local = $state<string | null>(null);
	$effect(() => {
		local = iso
			? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
			: null;
	});
	const fallback = $derived(iso ? `${iso.slice(0, 16).replace('T', ' ')} UTC` : '');
</script>

{#if iso}<time datetime={iso}>{local ?? fallback}</time>{:else}<span>Not reported</span>{/if}
