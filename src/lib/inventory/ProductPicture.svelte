<script lang="ts">
	import type { Product } from './model';

	let { product }: { product: Pick<Product, 'photo' | 'picture' | 'category'> } = $props();

	// A steady colour per category, so products without a photo still look at home.
	const hue = $derived([...(product.category ?? '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 40));
</script>

<span class="pic" style={`--hue:${hue}`} aria-hidden="true">
	{#if product.photo}<img src={product.photo} alt="" />{:else}<b>{product.picture ?? '📦'}</b>{/if}
</span>

<style>
	.pic {
		display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; container-type: size;
		background: linear-gradient(140deg, hsl(var(--hue) 45% 50% / 0.28), hsl(var(--hue) 45% 50% / 0.08));
	}
	img { width: 100%; height: 100%; object-fit: cover; }
	b { font-size: 52cqmin; font-weight: 400; }
</style>
