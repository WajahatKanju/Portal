<script lang="ts">
	import { page } from '$app/state';
	import { periods } from '../reports/analytics';
	import { parsePeriod } from '../reports/view';

	const current = $derived(parsePeriod(page.url.searchParams.get('p')));
	const href = (id: string) => {
		const q = new URLSearchParams(page.url.search);
		q.set('p', id);
		return `?${q}`;
	};
</script>

<nav class="period" aria-label="Time period">
	{#each periods as p (p.id)}
		<a href={href(p.id)} data-sveltekit-replacestate data-sveltekit-noscroll data-sveltekit-keepfocus aria-current={current === p.id ? 'true' : undefined}>{p.label}</a>
	{/each}
</nav>

<style>
	.period { display: inline-flex; padding: 3px; gap: 2px; border-radius: 999px; background: var(--alt); border: 1px solid var(--border-subtle); max-width: 100%; overflow-x: auto; scrollbar-width: none; }
	a { padding: 7px 14px; border-radius: 999px; font-size: 0.85rem; font-weight: 700; color: var(--muted); text-decoration: none; white-space: nowrap; transition: background 0.2s, color 0.2s; }
	a:hover { color: var(--text); }
	a[aria-current='true'] { background: var(--primary); color: var(--on-primary); }
</style>
