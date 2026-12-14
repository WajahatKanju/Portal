<script lang="ts">
	import { reveal } from '../ui/reveal';

	const steps = [
		['Your shop', 'You keep selling at your counter, as always.'],
		['Goes online', 'Choose a look and the pages you want.'],
		['Opens in the app', 'Customers will find it and see what you have.'],
		['They reach you', 'They will see where you are and message you.']
	];
</script>

<ol use:reveal>
	{#each steps as [title, text], n (title)}
		<li style="--n: {n}"><b>{n + 1}</b><strong>{title}</strong><span>{text}</span></li>
	{/each}
</ol>

<style>
	ol { list-style: none; margin: 0; padding: 0; width: min(1080px, 100%); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; }
	li { display: grid; justify-items: center; align-content: start; gap: 10px; padding: 26px 20px; border-radius: 24px; background: var(--tile); border: 1px solid var(--border-subtle); text-align: center; animation: light 8s ease-in-out calc(var(--n) * 2s) infinite; }
	b { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-size: 1.1rem; }
	strong { font-size: 1.25rem; }
	span { color: var(--muted); }
	@keyframes light { 0%, 25%, 100% { border-color: var(--border-subtle); translate: 0 0; } 8%, 18% { border-color: var(--primary); translate: 0 -6px; } }
	@media (prefers-reduced-motion: reduce) { li { animation: none; } }
</style>
