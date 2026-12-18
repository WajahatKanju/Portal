<script lang="ts">
	import type { Snippet } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import type { Branch } from '../iam/nav';
	import type { NavItem } from '../nav';
	import { isActive } from '../nav';
	import ThemePicker from '../theme/ThemePicker.svelte';
	import Icon from '../ui/Icon.svelte';
	import BranchSwitcher from './BranchSwitcher.svelte';
	import { initials, scopeOf, tabsFor } from './branch-nav';
	import './shell.css';

	let {
		who,
		business,
		branches,
		menu,
		canMoney,
		signingOut,
		onlogout,
		children
	}: {
		who: string;
		business: string | null;
		branches: Branch[];
		menu: NavItem[];
		canMoney: boolean;
		signingOut: boolean;
		onlogout: () => void;
		children: Snippet;
	} = $props();

	const scope = $derived(scopeOf(page.url.pathname));
	const current = $derived(branches.find((b) => b.id === scope.branchId) ?? null);
	const scopeName = $derived(current ? current.name : 'All branches');
	// Phones get the first four in the bottom bar; the rest live behind "More".
	const primary = $derived(menu.slice(0, 4));
	const more = $derived(menu.slice(4));
	const tabs = $derived(current ? tabsFor(canMoney) : []);

	let scopeMenu = $state<HTMLDetailsElement | null>(null);
	let scopeSheet = $state<HTMLDialogElement | null>(null);
	let moreSheet = $state<HTMLDialogElement | null>(null);
	const closeAll = () => {
		scopeMenu?.removeAttribute('open');
		scopeSheet?.open && scopeSheet.close();
		moreSheet?.open && moreSheet.close();
	};
	afterNavigate(closeAll);
	const backdrop = (e: MouseEvent) => e.target === e.currentTarget && (e.currentTarget as HTMLDialogElement).close();
</script>

<a class="skip" href="#main">Skip to content</a>

<div class="shell">
	<!-- Wide screens: the whole business, always in reach. -->
	<aside class="side" aria-label="Business">
		<a class="brand" href="/reports"><b>◆</b> Portal</a>
		{#if business}<p class="biz">{business}</p>{/if}

		<details class="scope" bind:this={scopeMenu}>
			<summary aria-label="Switch branch">
				<b class="av" aria-hidden="true">{current ? initials(current.name) : '∗'}</b>
				<span class="t"><small>Viewing</small><strong>{scopeName}</strong></span>
				<span class="chev" aria-hidden="true">⌄</span>
			</summary>
			<div class="pop"><BranchSwitcher {branches} onpick={() => scopeMenu?.removeAttribute('open')} /></div>
		</details>

		<nav aria-label="Main">
			{#each menu as link (link.href)}
				<a href={link.href} aria-current={isActive(page.url.pathname, link.href) && !(link.href === '/shops' && current) ? 'page' : undefined}>
					{#if link.icon}<span class="ic" aria-hidden="true"><Icon name={link.icon} /></span>{/if}{link.label}
				</a>
			{/each}
		</nav>

		{#if current}
			<nav class="branch" aria-label="{current.name} sections">
				<h2>{current.name}</h2>
				{#each tabs as t (t.slug)}
					<a href="/shops/{current.id}{t.slug ? `/${t.slug}` : ''}" aria-current={scope.tab === t.slug ? 'page' : undefined}>
						<span>{t.label}</span><small>{t.hint}</small>
					</a>
				{/each}
			</nav>
		{/if}

		<div class="foot">
			<span class="who" title={who}>{who}</span>
			<ThemePicker />
			<button type="button" class="btn small" onclick={onlogout} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
		</div>
	</aside>

	<div class="body">
		<!-- Phones: a slim bar that says where you are. -->
		<header class="topbar">
			<a class="brand" href="/reports"><b>◆</b></a>
			<button type="button" class="scope-chip" onclick={() => scopeSheet?.showModal()} aria-haspopup="dialog">
				<b class="av" aria-hidden="true">{current ? initials(current.name) : '∗'}</b>
				<span>{scopeName}</span><span class="chev" aria-hidden="true">⌄</span>
			</button>
		</header>

		<main class="main" id="main" tabindex="-1">{@render children()}</main>
	</div>
</div>

<nav class="tabbar" aria-label="Main">
	{#each primary as link (link.href)}
		<a href={link.href} aria-current={isActive(page.url.pathname, link.href) && !(link.href === '/shops' && current) ? 'page' : undefined}>
			{#if link.icon}<span class="ti" aria-hidden="true"><Icon name={link.icon} /></span>{/if}{link.label}
		</a>
	{/each}
	<button type="button" onclick={() => moreSheet?.showModal()} aria-haspopup="dialog"><span class="ti" aria-hidden="true"><Icon name="more" /></span>More</button>
</nav>

<dialog class="sheet" bind:this={scopeSheet} onclick={backdrop} aria-label="Choose branch">
	<div class="grab" aria-hidden="true"></div>
	<h2>Where to?</h2>
	<BranchSwitcher {branches} onpick={() => scopeSheet?.close()} />
</dialog>

<dialog class="sheet" bind:this={moreSheet} onclick={backdrop} aria-label="More">
	<div class="grab" aria-hidden="true"></div>
	<h2>{business ?? 'More'}</h2>
	<nav class="more" aria-label="More">
		{#each more as link (link.href)}
			<a href={link.href}>{#if link.icon}<span class="ic" aria-hidden="true"><Icon name={link.icon} /></span>{/if}{link.label}</a>
		{/each}
	</nav>
	<div class="row spread">
		<span class="hint">{who}</span>
		<ThemePicker />
	</div>
	<button type="button" class="btn" onclick={onlogout} disabled={signingOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>
</dialog>
