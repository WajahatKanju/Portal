<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import ShopTabs from '../../../../lib/ui/ShopTabs.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<ShopTabs shopId={page.params.id ?? ''} />
{@render children()}
