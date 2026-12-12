<script lang="ts">
	import { appPath } from '../paths';
	import { available, freshnessLabel, level, levelText, money, productFreshness, units, type Product, type Shop } from './model';
	import ProductPicture from './ProductPicture.svelte';
	import './inventory.css';

	let { products, shops, shopId = '' }: { products: Product[]; shops: Shop[]; shopId?: string } = $props();

	const where = (p: Product) =>
		shops
			.filter((s) => !shopId || s.id === shopId)
			.filter((s) => (p.variants?.length ? p.variants.flatMap((v) => v.stock) : p.stock).some((l) => l.shopId === s.id));
</script>

<ul class="inv-grid">
	{#each products as p (p.id)}
		{@const state = level(p, shopId)}
		{@const dates = productFreshness(p, shopId)}
		<li>
			<a class="inv-card" href={appPath(`/inventory/${p.id}`)}>
				<span class="inv-cover">
					<ProductPicture product={p} />
					<span class="badge" class:ok={state === 'ok'} class:warn={state === 'low'} class:bad={state === 'out'}><i class="dot"></i>{levelText(p, shopId)}</span>
				</span>
				<span class="inv-body">
					<strong>{p.name}</strong>
					<span class="inv-line">
						<span>{p.priceMinor !== undefined ? money(p.priceMinor) : ''}</span>
						<span class="hint">{available(p, shopId)} {p.unit ? units(p.unit, available(p, shopId)) : ''} left</span>
					</span>
					{#if p.variants?.length}
						<span class="inv-tags">{#each p.variants as v (v.id)}<span class="inv-tag">{v.name}</span>{/each}</span>
					{/if}
					<span class="inv-tags">
						{#each where(p) as shop (shop.id)}
							{@const here = level(p, shop.id)}
							<span class="inv-tag" class:low={here === 'low'} class:out={here === 'out'}>{shop.name}: {available(p, shop.id)}</span>
						{/each}
					</span>
					{#if dates !== 'good'}
						<span class="badge" class:warn={dates === 'soon'} class:bad={dates === 'expired'}>{freshnessLabel[dates]}</span>
					{/if}
				</span>
			</a>
		</li>
	{/each}
</ul>
