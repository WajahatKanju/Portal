<script lang="ts">
	import { onMount } from 'svelte';
	import { isSyncHealthy } from '../shop/gateway';
	import { isLocalHost } from '../dev/local';

	let healthy = $state<boolean | null>(null);
	let checkedAt = $state<Date | null>(null);

	const onLocalhost = typeof location !== 'undefined' && isLocalHost(location.hostname);

	const label = $derived(
		healthy === null
			? 'Checking sync server'
			: healthy
				? 'Sync server connected'
				: onLocalhost
					? 'Sync server down — run: npm run dev:mock'
					: 'Sync server disconnected'
	);
	const tooltip = $derived(
		checkedAt
			? `Last checked ${checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
			: 'Checking…'
	);

	onMount(() => {
		const check = async () => {
			healthy = await isSyncHealthy();
			checkedAt = new Date();
		};
		check();
		const timer = setInterval(check, 30_000);
		return () => clearInterval(timer);
	});
</script>

<span class="badge" class:ok={healthy === true} class:bad={healthy === false} role="status" title={tooltip}>
	<i class="dot"></i>{label}
</span>
