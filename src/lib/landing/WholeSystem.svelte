<script lang="ts">
	import { reveal } from '../ui/reveal';

	const groups = [
		['At the counter', ['Billing', 'Payments', 'Bookings', 'Orders', 'Customers']],
		['In the storeroom', ['Products', 'Stock', 'Suppliers', 'Prices and offers']],
		['With your money', ['Money accounts', 'Expenses', 'Reports']],
		['Out to the world', ['WhatsApp', 'Online storefront', 'Owner portal']],
		['Keeping it safe', ['Safe sign-in', 'Syncing', 'Monitoring']]
	] as const;
	const total = groups.reduce((n, g) => n + g[1].length, 0);
</script>

<div class="whole" use:reveal>
	<p class="core"><strong>{total}</strong><span>parts, working as one shop</span></p>
	<ul>
		{#each groups as [name, parts] (name)}
			<li>
				<h3>{name}</h3>
				<p>{#each parts as part (part)}<span>{part}</span>{/each}</p>
			</li>
		{/each}
	</ul>
</div>

<style>
	.whole { width: min(1080px, 100%); display: grid; justify-items: center; }
	.core { display: grid; place-content: center; text-align: center; width: 180px; aspect-ratio: 1; margin: 0; padding: 16px; border-radius: 50%; border: 2px solid var(--border-gold); background: var(--tile); }
	.core strong { font-size: 3.5rem; line-height: 1; color: var(--primary); }
	.core span { color: var(--muted); font-size: 0.85rem; }
	ul { position: relative; list-style: none; margin: 0; padding: 32px 0 0; width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 12px; }
	ul::before { content: ''; position: absolute; top: 0; left: 50%; height: 32px; border-left: 2px solid var(--border-gold); }
	li { padding: 20px 16px; border-radius: 20px; background: var(--tile); border-top: 3px solid var(--primary); text-align: center; }
	h3 { margin: 0 0 12px; font-size: 1rem; }
	li p { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 0; }
	li span { padding: 6px 12px; border-radius: 999px; background: var(--alt); font-size: 0.85rem; font-weight: 600; }
</style>
