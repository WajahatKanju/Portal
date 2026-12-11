<script lang="ts">
	import { onMount, type Component, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { isLocalHost } from '../lib/dev/local';
	import { createIamClient } from '../lib/iam/client';
	import { appPath } from '../lib/paths';
	import './portal.css';
	import './motion.css';
	import './polish.css';
	import GoldCursor from '../lib/ui/GoldCursor.svelte';

	type NavOwner = { name: string | null } | null;

	let { children, data }: { children: Snippet; data: { owner: NavOwner } } = $props();
	let theme = $state<'dark' | 'light'>('dark');
	let DevTools = $state.raw<Component | null>(null);
	let signingOut = $state(false);
	let signOutFailed = $state(false);

	const owner = $derived(data.owner);
	const who = $derived(owner?.name?.trim() || 'My account');

	const links = [
		{ href: appPath('/shops'), label: 'My Shops' },
		{ href: appPath('/create-storefront'), label: 'Create' },
		{ href: appPath('/account'), label: 'Account' }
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

<nav class="nav" aria-label="Main">
	<a class="brand" href={appPath('/')}><b>◆</b> Portal</a>
	{#if owner}
		{#each links as link (link.href)}
			<a class="link" href={link.href} aria-current={page.url.pathname.startsWith(link.href) ? 'page' : undefined}>
				{link.label}
			</a>
		{/each}
		<span class="who">{who}</span>
	{:else}
		<a class="link" href={appPath('/login')} aria-current={page.url.pathname === appPath('/login') ? 'page' : undefined}>Sign in</a>
		<a class="link" href={appPath('/register')} aria-current={page.url.pathname === appPath('/register') ? 'page' : undefined}>Create account</a>
	{/if}
	<button
		type="button"
		class="btn small"
		aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
		onclick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
	>
		{theme === 'dark' ? 'Light' : 'Dark'}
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

{#if DevTools}<DevTools />{/if}
<GoldCursor />
