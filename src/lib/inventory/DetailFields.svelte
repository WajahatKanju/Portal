<script lang="ts">
	import type { Product } from './model';
	import ProductPicture from './ProductPicture.svelte';

	let { product, money }: { product?: Product; money: boolean } = $props();

	let preview = $state('');
	let problem = $state('');
	const amount = (minor?: number) => (minor === undefined ? '' : String(minor / 100));

	/** Shrinks the chosen photo in the browser, so it stays small and quick. */
	async function choose(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		try {
			const image = await createImageBitmap(file);
			const scale = Math.min(1, 640 / Math.max(image.width, image.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width * scale);
			canvas.height = Math.round(image.height * scale);
			canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
			preview = canvas.toDataURL('image/jpeg', 0.8);
			problem = '';
		} catch {
			problem = 'That file isn’t a photo we can open.';
		}
	}
</script>

<div class="photo">
	<span class="frame"><ProductPicture product={{ ...product, photo: preview || product?.photo }} /></span>
	<label class="field">Photo
		<input type="file" accept="image/*" onchange={choose} />
		<span class="hint">Take one with your phone, or choose one you have.</span>
		{#if problem}<span class="error" role="alert">{problem}</span>{/if}
	</label>
	<input type="hidden" name="photo" value={preview} />
</div>
<div class="inv-fields">
	<label class="field wide">Product name <input class="input" name="name" value={product?.name ?? ''} required maxlength="80" /></label>
	<label class="field">Category <input class="input" name="category" value={product?.category ?? ''} placeholder="Grocery" maxlength="40" /></label>
	<label class="field">Sold by the <input class="input" name="unit" value={product?.unit ?? ''} placeholder="pack, bottle, kg" maxlength="20" /></label>
	<label class="field">Selling price (Rs) <input class="input" name="price" inputmode="decimal" value={amount(product?.priceMinor)} /></label>
	{#if money}<label class="field">You pay (Rs) <input class="input" name="cost" inputmode="decimal" value={amount(product?.costMinor)} /></label>{/if}
	<label class="field">Barcode <input class="input" name="code" value={product?.code ?? ''} maxlength="40" /></label>
	<label class="field">Warn me when only this many are left <input class="input" name="lowAt" type="number" min="0" value={product?.lowAt ?? ''} placeholder="5" /></label>
</div>

<style>
	.photo { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
	.frame { width: 112px; height: 112px; border-radius: var(--r-card); overflow: hidden; }
	input[type='file'] { font: inherit; font-weight: 400; max-width: 100%; }
</style>
