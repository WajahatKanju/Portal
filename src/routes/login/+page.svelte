<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { safeNext } from '../../lib/auth/redirect';
	import IamLoginFlow from '../../lib/iam/ui/IamLoginFlow.svelte';

	async function finish() {
		await goto(safeNext(page.url.searchParams.get('next')), { invalidateAll: true });
	}
</script>

<svelte:head><title>Sign in · Portal</title></svelte:head>

<IamLoginFlow onsuccess={finish} />
