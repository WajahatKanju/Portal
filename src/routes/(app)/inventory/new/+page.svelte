<script lang="ts">
	import { enhance } from '$app/forms';
	import DetailFields from '../../../../lib/inventory/DetailFields.svelte';
	import { appPath } from '../../../../lib/paths';
	import PageHeader from '../../../../lib/ui/PageHeader.svelte';
	import '../../../../lib/inventory/inventory.css';

	let { data, form }: { data: { money: boolean; shops: { id: string; name: string }[] }; form: { message?: string } | null } = $props();
</script>

<svelte:head><title>Add a product · Portal</title></svelte:head>

<PageHeader title="Add a product" subtitle="It is sent to your shop and appears on the till within moments." back={{ href: appPath('/inventory'), label: 'My products' }} />

{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}

<form method="POST" class="card inv-form" use:enhance={() => ({ update }) => update({ reset: false })}>
	<label class="field">Which shop sells it
		<select class="input" name="shopId" required>
			{#each data.shops as shop (shop.id)}<option value={shop.id}>{shop.name}</option>{/each}
		</select>
	</label>
	<DetailFields money={data.money} creating />
	<label class="field">How many do you have now <input class="input" name="quantity" type="number" min="0" value="0" /></label>
	<button class="btn primary">Add product</button>
</form>
