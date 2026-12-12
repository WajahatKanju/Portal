<script lang="ts">
	import { appPath } from '../paths';
	import { available, freshnessLabel, level, levelText, money, productFreshness, units, type Product } from './model';
	import ProductPicture from './ProductPicture.svelte';
	import './inventory.css';

	let { products, shopId = '' }: { products: Product[]; shopId?: string } = $props();
</script>

<ul class="inv-list">
	{#each products as p (p.id)}
		{@const state = level(p, shopId)}
		{@const dates = productFreshness(p, shopId)}
		<li>
			<a class="inv-row" href={appPath(`/inventory/${p.id}`)}>
				<span class="inv-thumb"><ProductPicture product={p} /></span>
				<span class="inv-name">
					<strong>{p.name}</strong>
					{#if dates !== 'good'}
						<span class="badge" class:warn={dates === 'soon'} class:bad={dates === 'expired'}>{freshnessLabel[dates]}</span>
					{/if}
					<span class="hint">
						{[p.category, p.variants?.length ? `${p.variants.length} options` : p.priceMinor !== undefined ? money(p.priceMinor) : ''].filter(Boolean).join(' · ')}
					</span>
				</span>
				<span class="inv-amount">
					<b>{available(p, shopId)}</b>
					<span class="hint">{p.unit ? `${units(p.unit, available(p, shopId))} left` : 'left'}</span>
				</span>
				<span class="badge" class:ok={state === 'ok'} class:warn={state === 'low'} class:bad={state === 'out'}>
					<i class="dot"></i>{levelText(p, shopId)}
				</span>
			</a>
		</li>
	{/each}
</ul>
