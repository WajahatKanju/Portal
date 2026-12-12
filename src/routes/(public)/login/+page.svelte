<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { safeNext } from '../../../lib/auth/redirect';
	import IamLoginFlow from '../../../lib/iam/ui/IamLoginFlow.svelte';

	const registered = $derived(page.url.searchParams.get('registered') === '1');
	const reset = $derived(page.url.searchParams.get('reset') === '1');
	const initialPhone = $derived(page.url.searchParams.get('phone') ?? '');

	async function finish() {
		await goto(safeNext(page.url.searchParams.get('next')), { invalidateAll: true });
	}
</script>

<svelte:head><title>Sign in · Portal</title></svelte:head>

{#if registered}
	<p class="banner" role="status">Your business is ready. Sign in with your new password.</p>
{:else if reset}
	<p class="banner" role="status">Password updated. Sign in with your new password.</p>
{/if}

<IamLoginFlow {initialPhone} onsuccess={finish} />
