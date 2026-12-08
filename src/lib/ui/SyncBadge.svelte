<script lang="ts">
	import { onMount } from 'svelte';
	import { isSyncHealthy } from '../shop/gateway';

	let healthy = $state<boolean | null>(null);

	const label = $derived(
		healthy === null ? 'Checking sync server' : healthy ? 'Sync server connected' : 'Sync server disconnected'
	);

	onMount(() => {
		const check = async () => (healthy = await isSyncHealthy());
		check();
		const timer = setInterval(check, 30_000);
		return () => clearInterval(timer);
	});
</script>

<span class="badge" class:ok={healthy === true} class:bad={healthy === false} role="status">
	<i class="dot"></i>{label}
</span>
