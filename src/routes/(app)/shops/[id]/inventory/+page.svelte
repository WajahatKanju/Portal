<script lang="ts">
	import '../../../../../lib/ui/data-table.css';
	import ShopViewHeader from '../../../../../lib/ui/ShopViewHeader.svelte';
	import Time from '../../../../../lib/ui/Time.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let query = $state('');
	let lowOnly = $state(false);

	const lowCount = $derived(data.inventory.filter((item) => item.lowStock).length);
	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return data.inventory.filter(
			(item) =>
				(!lowOnly || item.lowStock) &&
				(!q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q))
		);
	});
</script>

<svelte:head><title>Inventory · {data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<ShopViewHeader
	shopId={data.shopId}
	shopName={data.shop?.name ?? 'Shop'}
	title="Inventory"
	freshness={data.freshness}
	failure={data.failure}
	code={data.code}
/>

{#if data.freshness}
	<section class="card enter" style="--i: 1">
		{#if data.inventory.length === 0}
			<h3>No stock reported yet</h3>
			<p class="muted">
				Stock appears here once the POS has synced. Check that the POS computer is linked and online.
			</p>
		{:else}
			<div class="dt-toolbar">
				<label class="sr-only" for="inventory-search">Search products</label>
				<input
					id="inventory-search"
					class="input"
					type="search" spellcheck="false" enterkeyhint="search"
					placeholder="Search by name or SKU"
					bind:value={query}
				/>
				<label class="check">
					<input type="checkbox" bind:checked={lowOnly} />
					Low stock only ({lowCount})
				</label>
			</div>

			{#if shown.length === 0}
				<p class="muted">Nothing matches that search.</p>
			{:else}
				<div class="dt-scroll">
					<table class="data-table">
						<thead>
							<tr>
								<th scope="col">Product</th>
								<th scope="col">SKU</th>
								<th scope="col">Location</th>
								<th scope="col" class="num">On hand</th>
								<th scope="col" class="num">Reserved</th>
								<th scope="col" class="num">Available</th>
								<th scope="col">Updated</th>
							</tr>
						</thead>
						<tbody>
							{#each shown as item (`${item.sku}|${item.location}`)}
								<tr>
									<th scope="row">{item.name}</th>
									<td><code>{item.sku}</code></td>
									<td>{item.location}</td>
									<td class="num">{item.onHand}</td>
									<td class="num">{item.reserved}</td>
									<td class="num">
										{item.available}
										{#if item.lowStock}<span class="badge warn"><i class="dot"></i>Low</span>{/if}
									</td>
									<td><Time iso={item.updatedAt} /></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="hint">Showing {shown.length} of {data.inventory.length} stock rows.</p>
			{/if}
		{/if}
	</section>
{/if}

<style>
	.sr-only {
		position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0;
		overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
	}
</style>
