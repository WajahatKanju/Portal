<script lang="ts">
	import { page } from '$app/state';
	import { scopeOf, tabsFor } from '../shell/branch-nav';

	/** The branch sections as a swipeable strip. On wide screens the sidebar shows them instead. */
	let { shopId }: { shopId: string } = $props();
	// Only report pages say; every other page keeps the full list.
	const canMoney = $derived((page.data as { canMoney?: boolean }).canMoney !== false);
	const tabs = $derived(tabsFor(canMoney).map((t) => ({ ...t, href: `/shops/${shopId}${t.slug ? `/${t.slug}` : ''}` })));
	const current = $derived(scopeOf(page.url.pathname).tab);
	let strip = $state<HTMLElement | null>(null);
	$effect(() => {
		current;
		strip?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
	});
</script>

<nav class="shop-tabs" aria-label="Branch sections" bind:this={strip}>
	{#each tabs as t (t.href)}
		<a href={t.href} aria-current={current === t.slug ? 'page' : undefined}>{t.label}</a>
	{/each}
</nav>

<style>
	.shop-tabs { position: sticky; top: 60px; z-index: 5; display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 0 16px; background: color-mix(in srgb, var(--surface) 92%, transparent); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border-subtle); }
	a { position: relative; padding: 12px 14px; white-space: nowrap; font-weight: 700; font-size: 0.9rem; color: var(--muted); text-decoration: none; transition: color 0.15s; }
	a:hover { color: var(--text); }
	a[aria-current='page'] { color: var(--primary); }
	a::after { content: ''; position: absolute; inset: auto 10px -1px; height: 3px; border-radius: 3px 3px 0 0; background: var(--primary); transform: scaleX(0); transition: transform 0.25s var(--ease); }
	a[aria-current='page']::after { transform: scaleX(1); }
	@media (min-width: 980px) { .shop-tabs { display: none; } }
</style>
