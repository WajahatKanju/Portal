<script lang="ts">
	import { enhance } from '$app/forms';
	import DetailFields from '../../../../lib/inventory/DetailFields.svelte';
	import { appPath } from '../../../../lib/paths';
	import PageHeader from '../../../../lib/ui/PageHeader.svelte';
	import '../../../../lib/inventory/inventory.css';

	let { data, form }: { data: { money: boolean }; form: { message?: string } | null } = $props();
</script>

<svelte:head><title>Add a product · Portal</title></svelte:head>

<PageHeader title="Add a product" subtitle="Start with the basics. You can add stock next." back={{ href: appPath('/inventory'), label: 'My products' }} />

{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}

<form method="POST" class="card inv-form" use:enhance={() => ({ update }) => update({ reset: false })}>
	<DetailFields money={data.money} />
	<button class="btn primary">Save product</button>
</form>
