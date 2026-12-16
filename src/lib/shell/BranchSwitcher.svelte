<script lang="ts">
	import { page } from '$app/state';
	import type { Branch } from '../iam/nav';
	import { allBranchesHref, initials, scopeOf, switchHref } from './branch-nav';

	/** The list of places you can be: everything, or one branch. Links, so it works without script. */
	let { branches, onpick }: { branches: Branch[]; onpick?: () => void } = $props();
	const scope = $derived(scopeOf(page.url.pathname));
	let q = $state('');
	const shown = $derived(branches.filter((b) => b.name.toLowerCase().includes(q.trim().toLowerCase())));
</script>

<div class="sw">
	{#if branches.length > 6}
		<input class="input" type="search" placeholder="Find a branch" aria-label="Find a branch" bind:value={q} />
	{/if}
	<ul>
		<li>
			<a href={allBranchesHref(page.url.search)} aria-current={scope.branchId === null && page.url.pathname.startsWith('/reports') ? 'true' : undefined} onclick={onpick}>
				<b class="av all" aria-hidden="true">∗</b>
				<span class="t"><strong>All branches</strong><small>{branches.length} {branches.length === 1 ? 'branch' : 'branches'} together</small></span>
			</a>
		</li>
		{#each shown as b (b.id)}
			<li>
				<a href={switchHref(page.url.pathname, page.url.search, b.id)} aria-current={scope.branchId === b.id ? 'true' : undefined} onclick={onpick}>
					<b class="av" aria-hidden="true">{initials(b.name)}</b>
					<span class="t"><strong>{b.name}</strong><small>{b.main ? 'Main branch' : 'Branch'}{b.status !== 'active' ? ` · ${b.status}` : ''}</small></span>
					<i class="dot" class:off={b.status !== 'active'} aria-hidden="true"></i>
				</a>
			</li>
		{/each}
		{#if shown.length === 0}<li class="none">No branch matches.</li>{/if}
	</ul>
</div>

<style>
	.sw { display: grid; gap: 8px; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; max-height: min(52vh, 420px); overflow-y: auto; }
	a { display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: 12px; color: var(--text); text-decoration: none; transition: background 0.15s; }
	a:hover { background: var(--alt); }
	a[aria-current='true'] { background: var(--primary-tint); }
	.av { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 10px; background: var(--alt); border: 1px solid var(--border-subtle); color: var(--primary); font-size: 0.8rem; letter-spacing: 0.02em; }
	a[aria-current='true'] .av { background: var(--primary); color: var(--on-primary); border-color: var(--primary); }
	.av.all { font-size: 1.1rem; }
	.t { display: grid; min-width: 0; flex: 1; line-height: 1.25; }
	strong { font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	small { color: var(--muted); font-size: 0.74rem; }
	.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--success); flex: none; }
	.dot.off { background: var(--warning); }
	.none { padding: 10px; color: var(--muted); font-size: 0.85rem; }
</style>
