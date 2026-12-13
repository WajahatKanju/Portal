<script lang="ts">
	import { onMount, type Component, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { isLocalHost } from '../lib/dev/local';
	import { createIamClient } from '../lib/iam/client';
	import { appPath } from '../lib/paths';
	import { appNav, publicNav, isActive } from '../lib/nav';
	import '../lib/styles/tokens.css';
	import './portal.css';
	import './motion.css';
	import './polish.css';
	import Icon from '../lib/ui/Icon.svelte';
	import type { Permission } from '../lib/access';
	import NavProgress from '../lib/ui/NavProgress.svelte';
	import GoldCursor from '../lib/ui/GoldCursor.svelte';

	type NavOwner = { name: string | null; granted?: Permission[] } | null;

	let { children, data }: { children: Snippet; data: { owner: NavOwner } } = $props();
	let theme = $state<'dark' | 'light'>('dark');
	let DevTools = $state.raw<Component | null>(null);
	let signingOut = $state(false);
	let signOutFailed = $state(false);

	const owner = $derived(data.owner);
	const who = $derived(owner?.name?.trim() || 'My account');
	const menu = $derived(appNav(data.owner?.granted ?? []));
	const links = $derived(owner ? menu : publicNav);

	function applyTheme(next: 'dark' | 'light') {
		theme = next;
		document.documentElement.dataset.theme = next;
		document
			.querySelector('meta[name="theme-color"]')
			?.setAttribute('content', next === 'light' ? '#faf7f0' : '#0d0c0a');
		try {
			localStorage.setItem('portal.theme', next);
		} catch {
			// Preference lasts for this visit only.
		}
	}

	async function logout() {
		if (signingOut) return;
		signingOut = true;
		signOutFailed = false;
		const result = await createIamClient().logout();
		signingOut = false;
		if (!result.ok) {
			signOutFailed = true;
			return;
		}
		await goto(appPath('/login'), { invalidateAll: true });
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
<NavProgress />

<nav class="nav" class:owner={!!owner} aria-label="Main">
	<a class="brand" href={appPath('/')}><b>◆</b> Portal</a>
	{#each links as link (link.href)}
		<a class="link" href={link.href} aria-current={isActive(page.url.pathname, link.href) ? 'page' : undefined}>
			{link.label}
		</a>
	{/each}
	{#if owner}<span class="who">{who}</span>{/if}
	<button
		type="button"
		class="btn small"
		aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
		onclick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
	>
		{theme === 'dark' ? '☀' : '☾'}
	</button>
	{#if owner}
		<button type="button" class="btn small" onclick={logout} disabled={signingOut}>
			{signingOut ? 'Signing out…' : 'Sign out'}
		</button>
	{/if}
</nav>
{#if signOutFailed}
	<p class="nav-error" role="alert">Couldn't sign out. Check your connection and try again.</p>
{/if}

<main class="main" id="main" tabindex="-1">{@render children()}</main>

{#if owner}
	<nav class="tabbar" aria-label="Main">
		{#each menu as link (link.href)}
			<a href={link.href} aria-current={isActive(page.url.pathname, link.href) ? 'page' : undefined}>
				{#if link.icon}<span class="ti" aria-hidden="true"><Icon name={link.icon} /></span>{/if}{link.label}
			</a>
		{/each}
	</nav>
{/if}

{#if DevTools}<DevTools />{/if}
<GoldCursor />
