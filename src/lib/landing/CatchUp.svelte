<script lang="ts">
	import { reveal } from '../ui/reveal';

	const steps = [
		['Sell', 'The sale is saved on your counter straight away.'],
		['Share', 'The other counters in the shop hear about it.'],
		['Catch up', 'When there is internet, your branches and phone get it too.']
	];
</script>

<ol use:reveal>
	{#each steps as [title, text], n (title)}
		<li><b>{n + 1}</b><strong>{title}</strong><span>{text}</span></li>
	{/each}
</ol>

<style>
	ol { list-style: none; margin: 0; padding: 0; width: min(1080px, 100%); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 12px; }
	li { display: grid; justify-items: center; align-content: start; gap: 8px; padding: 24px; border-radius: 20px; background: var(--tile); text-align: center; }
	b { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: var(--on-primary); }
	strong { font-size: 1.3rem; }
	span { color: var(--muted); }
</style>
