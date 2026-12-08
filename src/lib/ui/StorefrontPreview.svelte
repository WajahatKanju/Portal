<script lang="ts">
	import { initials } from '../shop/domain';

	let { name, address }: { name: string; address: string } = $props();
</script>

<figure class="preview">
	<div class="preview-bar"><i></i><i></i><i></i><span>{address}</span></div>
	<div class="preview-body">
		<div class="preview-head">
			<b class="monogram">{initials(name)}</b>
			<strong>{name.trim() || 'Your shop'}</strong>
		</div>
		<div class="preview-hero"></div>
		<div class="preview-grid">
			{#each [1, 2, 3] as item (item)}
				<div><span></span><em></em><em></em></div>
			{/each}
		</div>
	</div>
	<figcaption>Illustration only. The server assigns the final address.</figcaption>
</figure>
