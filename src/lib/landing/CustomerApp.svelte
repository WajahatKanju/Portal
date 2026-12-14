<script lang="ts">
	import { reveal } from '../ui/reveal';

	const points = [
		['Customers find your shop', 'They open one app and see the shops and what they sell.'],
		['They know you are open', 'Your shop shows when it is online.'],
		['They find their way to you', 'Your shop on the map, with GPS directions.'],
		['They message you', 'Questions and replies, right inside the app.']
	];
</script>

<div class="capp" use:reveal>
	<div class="phone" aria-hidden="true">
		<div class="card">
			<strong>Main Bazaar Shop</strong>
			<span class="open">● Open now</span>
			<p><span>Rice</span><span>Cooking oil</span><span>Tea</span></p>
		</div>
		<svg viewBox="0 0 240 110">
			<path class="road" d="M24 90 C 80 90, 70 34, 130 46 S 190 40, 206 26" />
			<circle class="you" cx="24" cy="90" r="7" />
			<path class="pin" d="M206 30s12-10 12-18a12 12 0 1 0-24 0c0 8 12 18 12 18Z" />
		</svg>
		<p class="msg them">Do you have basmati rice?</p>
		<p class="msg me">Yes, 5 kg bags are in.</p>
	</div>
	<ul>
		{#each points as [title, text] (title)}
			<li><strong>{title}</strong><span>{text}</span></li>
		{/each}
	</ul>
</div>

<style>
	.capp { width: min(900px, 100%); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 32px; align-items: center; }
	.phone { justify-self: center; width: min(280px, 100%); display: grid; gap: 12px; padding: 20px 14px 24px; border-radius: 36px; border: 6px solid var(--border-gold); background: var(--tile); }
	.card { display: grid; gap: 6px; padding: 14px; border-radius: 16px; background: var(--alt); }
	.open { color: var(--success); font-size: 0.85rem; font-weight: 700; }
	.card p { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
	.card p span { padding: 4px 10px; border-radius: 999px; background: var(--tile); font-size: 0.8rem; }
	svg { width: 100%; border-radius: 16px; background: var(--alt); }
	.road { fill: none; stroke: var(--primary); stroke-width: 3; stroke-dasharray: 6 7; }
	.you { fill: var(--success); }
	.pin { fill: var(--primary); }
	.msg { margin: 0; max-width: 85%; padding: 10px 14px; border-radius: 16px; font-size: 0.85rem; }
	.them { background: var(--alt); }
	.me { justify-self: end; background: var(--primary); color: var(--on-primary); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
	li { display: grid; gap: 4px; padding: 18px 22px; border-radius: 20px; background: var(--tile); }
	li span { color: var(--muted); }
</style>
