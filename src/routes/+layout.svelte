<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import './portal.css';

	let { children }: { children: Snippet } = $props();
	let theme = $state<'dark' | 'light'>('dark');

	const links = [
		{ href: '/create-storefront', label: 'Create' },
		{ href: '/dashboard', label: 'My Shops' }
	];

	function applyTheme(next: 'dark' | 'light') {
		theme = next;
		document.documentElement.dataset.theme = next;
		try {
			localStorage.setItem('portal.theme', next);
		} catch {
			// Preference lasts for this visit only.
		}
	}

	onMount(() => {
		try {
			if (localStorage.getItem('portal.theme') === 'light') applyTheme('light');
		} catch {
			// Storage blocked: keep the default theme.
		}
	});
</script>

<nav class="nav">
	<a class="brand" href="/"><b>◆</b> Portal</a>
	{#each links as link (link.href)}
		<a class="link" href={link.href} aria-current={page.url.pathname.startsWith(link.href) ? 'page' : undefined}>
			{link.label}
		</a>
	{/each}
	<button type="button" class="btn small" onclick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}>
		{theme === 'dark' ? 'Light' : 'Dark'}
	</button>
</nav>

<main class="main">{@render children()}</main>
