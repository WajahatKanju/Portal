<script lang="ts">
	import { appPath } from '../../../lib/paths';
	import { filterProducts, level, money, productFreshness, stockValue, stockedIn, type Level } from '../../../lib/inventory/model';
	import ProductGrid from '../../../lib/inventory/ProductGrid.svelte';
	import ProductList from '../../../lib/inventory/ProductList.svelte';
	import SampleNote from '../../../lib/inventory/SampleNote.svelte';
	import { page } from '$app/state';
	import { ago } from '../../../lib/inventory/model';
	import type { Catalog } from '../../../lib/inventory/source';
	import EmptyState from '../../../lib/ui/EmptyState.svelte';
	import PageHeader from '../../../lib/ui/PageHeader.svelte';
	import StatCard from '../../../lib/ui/StatCard.svelte';
	import '../../../lib/inventory/inventory.css';

	let { data }: { data: Catalog } = $props();

	let query = $state('');
	let layout = $state<'pictures' | 'list'>('pictures');
	let shopId = $state('');
	let category = $state('');
	let only = $state<Level | 'dated' | ''>('');

	const inShop = $derived(data.products.filter((p) => stockedIn(p, shopId)));
	const low = $derived(inShop.filter((p) => level(p, shopId) === 'low').length);
	const out = $derived(inShop.filter((p) => level(p, shopId) === 'out').length);
	const tracksDates = $derived(inShop.some((p) => p.batches?.length));
	const dated = $derived(inShop.filter((p) => productFreshness(p, shopId) !== 'good').length);
	const value = $derived(stockValue(inShop, shopId));
	const categories = $derived([...new Set(inShop.flatMap((p) => (p.category ? [p.category] : [])))]);
	const shown = $derived(
		filterProducts(data.products, {
			query,
			shopId,
			category,
			level: only === 'dated' ? '' : only,
			dated: only === 'dated'
		})
	);

	function clear() {
		query = category = '';
		only = '';
	}
</script>

<svelte:head><title>My products · Portal</title></svelte:head>

<PageHeader title="My products" subtitle="Everything on your shelves, at a glance.">
	{#snippet actions()}
		<a class="btn" href={appPath('/inventory/running-low')}>What to reorder ({low + out})</a>
		<a class="btn primary" href={appPath('/inventory/new')}>+ Add product</a>
	{/snippet}
</PageHeader>

{#if data.sample}<SampleNote />{/if}
{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}
{#if page.url.searchParams.get('added')}<p class="banner success" role="status">Sent to your shop. It shows up on the till within moments, and here once the till confirms.</p>{/if}
{#if data.asOf}
	{@const seen = Object.values(data.asOf).filter((v): v is string => !!v).sort().at(-1)}
	{#if seen}<p class="hint" role="status">Shelves as your till last reported: {ago(seen)}.</p>{/if}
{/if}

<div class="inv-stats enter" style="--i: 1">
	<StatCard label="Products" value={inShop.length} />
	<StatCard label="Running low" value={low} hint={low ? 'Order more soon' : 'All good'} />
	<StatCard label="Sold out" value={out} hint={out ? 'Customers can’t buy these' : 'Nothing missing'} />
	{#if tracksDates}<StatCard label="Check the dates" value={dated} hint={dated ? 'Expired or expiring soon' : 'All fresh'} />{/if}
	{#if value !== null}<StatCard label="Worth on your shelves" value={money(value)} hint="At selling price" />{/if}
</div>

<div class="inv-tools enter" style="--i: 2">
	<input class="input search" type="search" spellcheck="false" enterkeyhint="search" bind:value={query} placeholder="Find a product by name or barcode" aria-label="Find a product" />
	{#if data.shops.length > 1}
		<select class="input" bind:value={shopId} onchange={() => (category = '')} aria-label="Choose a shop">
			<option value="">All my shops</option>
			{#each data.shops as shop (shop.id)}<option value={shop.id}>{shop.name}</option>{/each}
		</select>
	{/if}
	<select class="input" bind:value={only} aria-label="Show">
		<option value="">Everything</option>
		<option value="ok">In stock</option>
		<option value="low">Running low</option>
		<option value="out">Sold out</option>
		{#if tracksDates}<option value="dated">Expired or expiring soon</option>{/if}
	</select>
</div>

{#if categories.length > 1}
	<div class="inv-chips" role="group" aria-label="Kind of product">
		<button type="button" class="inv-chip" aria-pressed={category === ''} onclick={() => (category = '')}>All</button>
		{#each categories as name (name)}
			<button type="button" class="inv-chip" aria-pressed={category === name} onclick={() => (category = name)}>{name}</button>
		{/each}
	</div>
{/if}

{#if data.products.length === 0}
	<EmptyState title="No products yet" icon="📦">Your products will show up here once your shop is connected.</EmptyState>
{:else if shown.length === 0}
	<EmptyState title="We couldn’t find that" icon="🔍">
		Try another name, or look through everything.
		{#snippet action()}<button type="button" class="btn" onclick={clear}>Show all products</button>{/snippet}
	</EmptyState>
{:else}
	<div class="row spread">
		<p class="hint" role="status">{shown.length} {shown.length === 1 ? 'product' : 'products'}</p>
		<div class="inv-chips" role="group" aria-label="How to show products">
			<button type="button" class="inv-chip" aria-pressed={layout === 'pictures'} onclick={() => (layout = 'pictures')}>Pictures</button>
			<button type="button" class="inv-chip" aria-pressed={layout === 'list'} onclick={() => (layout = 'list')}>List</button>
		</div>
	</div>
	{#if layout === 'pictures'}
		<ProductGrid products={shown} shops={data.shops} {shopId} />
	{:else}
		<ProductList products={shown} {shopId} />
	{/if}
{/if}
