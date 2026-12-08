<script lang="ts">
	import { onMount, type Component, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { isLocalHost } from '../lib/dev/local';
	import './portal.css';
	import './motion.css';

	let { children }: { children: Snippet } = $props();
	let theme = $state<'dark' | 'light'>('dark');
	let DevTools = $state.raw<Component | null>(null);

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
		// Dev builds on a loopback host only. In production this branch is removed at build time.
		if (import.meta.env.DEV && isLocalHost(location.hostname)) {
			import('../lib/dev/DevToolsButton.svelte').then((m) => (DevTools = m.default));
		}
	});
</script>

<a class="skip" href="#main">Skip to content</a>

<nav class="nav" aria-label="Main">
	<a class="brand" href="/"><b>◆</b> Portal</a>
	{#each links as link (link.href)}
		<a class="link" href={link.href} aria-current={page.url.pathname.startsWith(link.href) ? 'page' : undefined}>
			{link.label}
		</a>
	{/each}
	<button
		type="button"
		class="btn small"
		aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
		onclick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
	>
		{theme === 'dark' ? 'Light' : 'Dark'}
	</button>
</nav>

<main class="main" id="main" tabindex="-1">{@render children()}</main>

{#if DevTools}<DevTools />{/if}
