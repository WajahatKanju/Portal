<script lang="ts">
	import { page } from '$app/state';
	import { isActive } from '../nav';

	type Tab = { href: string; label: string; exact?: boolean };

	// `current` forces the active tab (used by the style guide). Normally it follows the URL.
	let { items, label = 'Sections', current }: { items: Tab[]; label?: string; current?: string } = $props();

	const active = (tab: Tab) =>
		current !== undefined
			? current === tab.href
			: tab.exact
				? page.url.pathname === tab.href
				: isActive(page.url.pathname, tab.href);
</script>

<nav class="tabs" aria-label={label}>
	{#each items as tab (tab.href)}
		<a href={tab.href} aria-current={active(tab) ? 'page' : undefined}>{tab.label}</a>
	{/each}
</nav>

<style>
	.tabs {
		display: flex;
		gap: var(--space-1);
		overflow-x: auto;
		border-bottom: 1px solid var(--border-subtle);
		scrollbar-width: none;
	}
	a {
		position: relative;
		padding: 10px 14px;
		white-space: nowrap;
		font-weight: 600;
		font-size: 0.92rem;
		color: var(--muted);
		text-decoration: none;
		transition: color var(--dur-fast);
	}
	a:hover {
		color: var(--text);
	}
	a[aria-current='page'] {
		color: var(--primary);
	}
	a::after {
		content: '';
		position: absolute;
		inset: auto 10px -1px;
		height: 2px;
		border-radius: 2px;
		background: var(--primary);
		transform: scaleX(0);
		transition: transform var(--dur) var(--ease);
	}
	a[aria-current='page']::after {
		transform: scaleX(1);
	}
</style>
