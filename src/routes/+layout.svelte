<script lang="ts">
	import { onMount, type Component, type Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { isLocalHost } from '../lib/dev/local';
	import { createIamClient } from '../lib/iam/client';
	import { appPath } from '../lib/paths';
	import { appNav, publicNav, isActive } from '../lib/nav';
	import '../lib/styles/tokens.css';
	import '../lib/styles/themes.css';
	import ThemePicker from '../lib/theme/ThemePicker.svelte';
	import './portal.css';
	import './motion.css';
	import './polish.css';
	import './topbar.css';
	import type { Permission } from '../lib/access';
	import type { Branch } from '../lib/iam/nav';
	import AppShell from '../lib/shell/AppShell.svelte';
	import NavProgress from '../lib/ui/NavProgress.svelte';
	import GoldCursor from '../lib/ui/GoldCursor.svelte';

	type NavOwner = { name: string | null; granted?: Permission[]; branches?: Branch[] } | null;

	let { children, data }: { children: Snippet; data: { owner: NavOwner } } = $props();
	let DevTools = $state.raw<Component | null>(null);
	let signingOut = $state(false);
	let signOutFailed = $state(false);
	let scrolled = $state(false);

	const owner = $derived(data.owner);
	const who = $derived(owner?.name?.trim() || 'My account');
	const menu = $derived(appNav(data.owner?.granted ?? []));
	const links = publicNav;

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
		const onScroll = () => (scrolled = window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		// Dev builds on a loopback host only. In production this branch is removed at build time.
		if (import.meta.env.DEV && isLocalHost(location.hostname)) {
			import('../lib/dev/DevToolsButton.svelte').then((m) => (DevTools = m.default));
		}
		return () => window.removeEventListener('scroll', onScroll);
	});
</script>

<NavProgress />

{#if owner}
	<AppShell
		who={who}
		business={owner.name}
		branches={owner.branches ?? []}
		menu={menu}
		canMoney={(owner.granted ?? []).includes('money.view')}
		{signingOut}
		onlogout={logout}
	>
		{#if signOutFailed}
			<p class="banner" role="alert">Couldn't sign out. Check your connection and try again.</p>
		{/if}
		{@render children()}
	</AppShell>
{:else}
<a class="skip" href="#main">Skip to content</a>

<nav class="nav" class:scrolled aria-label="Main">
	<a class="brand" href={appPath('/')}><b>◆</b> Portal</a>
	{#each links as link (link.href)}
		<a class="link" class:cta={!owner && link.href === appPath('/register')} href={link.href} aria-current={isActive(page.url.pathname, link.href) ? 'page' : undefined}>
			{link.label}
		</a>
	{/each}
	<ThemePicker />
</nav>

<main class="main" id="main" tabindex="-1">{@render children()}</main>
{/if}

{#if DevTools}<DevTools />{/if}
<GoldCursor />
