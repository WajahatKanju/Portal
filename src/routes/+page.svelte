<script lang="ts">
	import { appPath } from '../lib/paths';
	import SyncBadge from '../lib/ui/SyncBadge.svelte';

	const steps = [
		{ title: 'Name your shop', text: 'Pick a free subdomain or bring your own domain.' },
		{ title: 'Get your Shop ID', text: 'Creating the storefront gives you the ID that identifies it.' },
		{ title: 'Connect your POS', text: 'Pair the desktop POS with that ID. The dashboard shows when it links.' }
	];
</script>

<svelte:head><title>Portal · Get your shop online</title></svelte:head>

<section class="hero">
	<div class="enter" style="--i: 0"><SyncBadge /></div>
	<h1 class="enter" style="--i: 1">Your counter, <em>now online.</em></h1>
	<p class="enter" style="--i: 2">Create a storefront for your shop and connect it to the point of sale you already use.</p>
	<div class="row enter" style="--i: 3">
		<a class="btn primary" href={appPath('/create-storefront')}>Create storefront</a>
		<a class="btn" href={appPath('/shops')}>Already have a shop?</a>
	</div>
</section>

<section class="grid">
	{#each steps as step, index (step.title)}
		<article class="card step-card enter" style="--i: {index + 4}">
			<span class="step">{index + 1}</span>
			<h3>{step.title}</h3>
			<p class="muted">{step.text}</p>
		</article>
	{/each}
</section>
