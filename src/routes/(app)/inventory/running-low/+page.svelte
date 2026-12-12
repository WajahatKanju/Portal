<script lang="ts">
	import { appPath } from '../../../../lib/paths';
	import { level } from '../../../../lib/inventory/model';
	import ProductList from '../../../../lib/inventory/ProductList.svelte';
	import SampleNote from '../../../../lib/inventory/SampleNote.svelte';
	import type { Catalog } from '../../../../lib/inventory/source';
	import EmptyState from '../../../../lib/ui/EmptyState.svelte';
	import PageHeader from '../../../../lib/ui/PageHeader.svelte';

	let { data }: { data: Catalog } = $props();

	const soldOut = $derived(data.products.filter((p) => level(p) === 'out'));
	const low = $derived(data.products.filter((p) => level(p) === 'low'));
</script>

<svelte:head><title>What to reorder · Portal</title></svelte:head>

<PageHeader
	title="What to reorder"
	subtitle="Sold out first, then the ones running low."
	back={{ href: appPath('/inventory'), label: 'My products' }}
/>

{#if data.sample}<SampleNote />{/if}

{#if soldOut.length === 0 && low.length === 0}
	<EmptyState title="Your shelves look good" icon="🎉">Nothing needs ordering right now.</EmptyState>
{/if}
{#if soldOut.length}
	<h2>Sold out ({soldOut.length})</h2>
	<ProductList products={soldOut} />
{/if}
{#if low.length}
	<h2>Running low ({low.length})</h2>
	<ProductList products={low} />
{/if}
