<script lang="ts">
	import SyncBadge from '../lib/ui/SyncBadge.svelte';

	const steps = [
		{ title: 'Name your shop', text: 'Pick a free subdomain or bring your own domain.' },
		{ title: 'Get your Shop ID', text: 'Creating the storefront gives you the ID that identifies it.' },
		{ title: 'Connect your POS', text: 'Pair the desktop POS with that ID. The dashboard shows when it links.' }
	];
</script>

<svelte:head><title>Portal · Get your shop online</title></svelte:head>

<section class="hero">
	<SyncBadge />
	<h1>Your counter, <em>now online.</em></h1>
	<p>Create a storefront for your shop and connect it to the point of sale you already use.</p>
	<div class="row">
		<a class="btn primary" href="/create-storefront">Create storefront</a>
		<a class="btn" href="/dashboard">Already have a shop?</a>
	</div>
</section>

<section class="grid">
	{#each steps as step, index (step.title)}
		<article class="card">
			<span class="step">{index + 1}</span>
			<h3>{step.title}</h3>
			<p class="muted">{step.text}</p>
		</article>
	{/each}
</section>
