<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { initials, searchShops, type SavedShop } from '../../lib/shop/domain';
	import { explain, fetchShopStatus } from '../../lib/shop/gateway';
	import { listShops, saveShop } from '../../lib/shop/registry';

	let shops = $state<SavedShop[] | null>(null);
	let query = $state('');
	let existingId = $state('');
	let adding = $state(false);
	let failure = $state<string | null>(null);

	const visible = $derived(searchShops(shops ?? [], query));

	onMount(() => {
		shops = listShops();
	});

	async function addExisting(event: SubmitEvent) {
		event.preventDefault();
		const shopId = existingId.trim();
		if (!shopId) return;

		adding = true;
		failure = null;
		try {
			const status = await fetchShopStatus(shopId);
			const known = listShops().find((s) => s.shopId === shopId);
			saveShop(
				known ?? {
					shopId,
					name: `Shop ${shopId.slice(-6)}`,
					storefrontUrl: status.storefront_url,
					domainType: null,
					addedAt: new Date().toISOString()
				}
			);
			await goto(`/dashboard/${encodeURIComponent(shopId)}`);
		} catch (error) {
			failure = explain(error);
		} finally {
			adding = false;
		}
	}
</script>

<svelte:head><title>My Shops · Portal</title></svelte:head>

<header class="row spread">
	<div>
		<h2>My shops</h2>
		<p class="muted">Shops saved in this browser.</p>
	</div>
	<a class="btn primary" href="/create-storefront">New storefront</a>
</header>

{#if shops && shops.length > 0}
	<input class="input" type="search" bind:value={query} placeholder="Search by name, address or ID" aria-label="Search shops" />
	<section class="grid">
		{#each visible as shop (shop.shopId)}
			<a class="card shop-card" href={`/dashboard/${encodeURIComponent(shop.shopId)}`}>
				<div class="row">
					<b class="monogram">{initials(shop.name)}</b>
					<strong>{shop.name}</strong>
				</div>
				<span class="hint" style="overflow-wrap: anywhere">{shop.storefrontUrl ?? shop.shopId}</span>
			</a>
		{:else}
			<p class="muted">No shop matches “{query}”.</p>
		{/each}
	</section>
{:else if shops}
	<section class="card">
		<h3>No shops here yet</h3>
		<p class="muted">Create a storefront, or add one you already have using its Shop ID.</p>
	</section>
{/if}

<form class="card" onsubmit={addExisting}>
	<h3>Add an existing shop</h3>
	{#if failure}<p class="banner" role="alert">{failure}</p>{/if}
	<label class="field">
		Shop ID
		<input class="input" bind:value={existingId} placeholder="Paste the Shop ID" />
	</label>
	<div class="row"><button class="btn" disabled={adding || !existingId.trim()}>{adding ? 'Checking…' : 'Add shop'}</button></div>
</form>
