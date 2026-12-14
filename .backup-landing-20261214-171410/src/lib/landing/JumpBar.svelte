<script lang="ts">
	import { onMount } from 'svelte';

	const all = [['hub', 'How it works'], ['stock', 'Stock'], ['money', 'Money'], ['store', 'Online shop'], ['capp', 'Customer app'], ['safe', 'Safety'], ['trials', 'Testing']];
	let links = $state(all);
	let here = $state('');

	onMount(() => {
		links = all.filter(([id]) => document.getElementById(id));
		const io = new IntersectionObserver(
			(seen) => seen.forEach((e) => { if (e.isIntersecting) here = e.target.querySelector('h2')?.id ?? ''; }),
			{ rootMargin: '-45% 0px -45% 0px' }
		);
		document.querySelectorAll('.land section').forEach((s) => io.observe(s));
		return () => io.disconnect();
	});
</script>

<nav aria-label="Parts of this page">
	{#each links as [id, label] (id)}
		<a href="#{id}" class:on={here === id} aria-current={here === id ? 'true' : undefined}>{label}</a>
	{/each}
</nav>

<style>
	nav { position: fixed; left: 50%; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); translate: -50% 0; z-index: 30; display: flex; gap: 4px; max-width: calc(100vw - 24px); overflow-x: auto; padding: 6px; border-radius: 999px; background: var(--card); border: 1px solid var(--border-gold); box-shadow: 0 12px 32px rgb(0 0 0 / 0.3); }
	a { flex: none; padding: 10px 16px; border-radius: 999px; color: var(--text); text-decoration: none; font-size: 0.88rem; font-weight: 700; transition: background 0.3s, color 0.3s; }
	a.on { background: var(--primary); color: var(--on-primary); }
</style>
