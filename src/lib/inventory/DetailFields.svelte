<script lang="ts">
	import type { Product } from './model';

	let { product, money, creating = false }: { product?: Product; money: boolean; creating?: boolean } = $props();

	const amount = (minor?: number) => (minor === undefined ? '' : String(minor / 100));

</script>

<div class="inv-fields">
	<label class="field wide">Product name <input class="input" name="name" value={product?.name ?? ''} required maxlength="80" /></label>
	<label class="field">Category <input class="input" name="category" value={product?.category ?? ''} placeholder="Grocery" maxlength="40" /></label>
	<label class="field">Selling price (Rs) <input class="input" name="price" inputmode="decimal" value={amount(product?.priceMinor)} /></label>
	{#if money}<label class="field">You pay (Rs) <input class="input" name="cost" inputmode="decimal" value={amount(product?.costMinor)} /></label>{/if}
	{#if creating}
		<label class="field">Product code <input class="input" name="code" required maxlength="40" placeholder="Scan the barcode, or make one up" /><span class="hint">Your till uses this to find the product.</span></label>
	{:else}
		<label class="field">Product code <input class="input" value={product?.code ?? ''} disabled /></label>
	{/if}
	<label class="field">Warn me when only this many are left <input class="input" name="lowAt" type="number" min="0" value={product?.lowAt ?? ''} placeholder="5" /></label>
</div>
