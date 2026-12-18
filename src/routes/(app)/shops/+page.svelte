<script lang="ts">
	import { appPath } from '../../../lib/paths';
	import { filterShops } from '../../../lib/shop/filter';
	import { initials } from '../../../lib/shop/domain';
	import Time from '../../../lib/ui/Time.svelte';
	import type { PageData } from './$types';

	const SEARCH_THRESHOLD = 3;
	const MAX_STAGGER = 8;

	let { data }: { data: PageData } = $props();
	let query = $state('');

	const visible = $derived(filterShops(data.shops, query));
	const total = $derived(data.shops.length);

	function followPointer(event: PointerEvent) {
		const card = event.currentTarget as HTMLElement;
		const box = card.getBoundingClientRect();
		card.style.setProperty('--x', `${event.clientX - box.left}px`);
		card.style.setProperty('--y', `${event.clientY - box.top}px`);
	}
</script>

<svelte:head><title>Branches · Portal</title></svelte:head>

<header class="row spread enter">
	<div>
		<h2>Branches</h2>
		{#if data.businessName}<p class="muted">{data.businessName}</p>{/if}
		{#if total > 0}<p class="hint">{total} {total === 1 ? 'branch' : 'branches'}</p>{/if}
		{#if data.statusNote}<p class="hint">{data.statusNote}</p>{/if}
	</div>
	{#if !data.failure}<a class="btn primary" href={appPath('/create-storefront')}>Add branch</a>{/if}
</header>

{#if data.failure}
	<p class="banner" role="alert">{data.failure}</p>
	<div class="row"><a class="btn" href={appPath('/shops')} data-sveltekit-reload>Try again</a></div>
{:else if total === 0}
	<section class="card empty enter" style="--i: 1">
		<span class="empty-mark" aria-hidden="true">✦</span>
		<h3>No branches yet</h3>
		<p class="muted">Platform has no branches for this business yet.</p>
	</section>
{:else}
	{#if total > SEARCH_THRESHOLD}
		<input
			class="input enter"
			style="--i: 1"
			type="search" spellcheck="false" enterkeyhint="search"
			bind:value={query}
			placeholder="Search by name or ID"
			aria-label="Search branches"
		/>
	{/if}

	<section class="grid">
		{#each visible as shop, index (shop.id)}
			{@const live = data.statuses?.[shop.id]}
			<article
				class="card tile enter"
				class:featured={shop.main}
				style="--i: {Math.min(index, MAX_STAGGER) + 2}"
				aria-label={shop.name}
				onpointermove={followPointer}
			>
				<div class="row">
					<b class="monogram">{initials(shop.name)}</b>
					<a class="title" href={appPath(`/shops/${shop.id}/overview`)}><strong>{shop.name}</strong></a>
				</div>
				<div class="row">
					<span class="badge" class:ok={shop.status === 'active'} class:warn={shop.status !== 'active'}>
						<i class="dot"></i>{shop.status}
					</span>
					{#if shop.main}<span class="main-chip">Main branch</span>{/if}
				</div>
				{#if live?.lastSeenAt}
					<span class="hint live">
						<span class="badge" class:ok={live.feedStatus === 'live'} class:warn={live.feedStatus !== 'live'}>
							<i class="dot"></i>{live.feedStatus === 'live' ? 'Live' : 'Last synced'}
						</span>
						POS last seen <Time iso={live.lastSeenAt} />
					</span>
				{:else if live?.unavailable}
					<span class="hint live">Live status unavailable</span>
				{:else if live}
					<span class="hint live">No POS data yet</span>
				{/if}
				<nav class="go" aria-label="{shop.name} shortcuts">
					<a href={appPath(`/shops/${shop.id}/overview`)}>Overview</a>
					<a href={appPath(`/shops/${shop.id}/counters`)}>Counters</a>
					<a href={appPath(`/shops/${shop.id}/stock`)}>Stock</a>
					<a href={appPath(`/shops/${shop.id}`)}>Setup</a>
				</nav>
				<span class="hint id">{shop.id}</span>
			</article>
		{:else}
			<p class="muted" role="status">No branch matches “{query}”.</p>
		{/each}
	</section>
{/if}

<style>
	.go { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.85rem; font-weight: 700; }
	.go a { text-decoration: none; }
	.go a:hover { text-decoration: underline; }
	h2,
	p {
		margin-block: 0 4px;
	}

	.tile {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		transition: translate 0.25s ease, border-color 0.25s, box-shadow 0.25s;
	}

	/* Gold spotlight that follows the pointer. */
	.tile::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: radial-gradient(240px circle at var(--x, 50%) var(--y, 0%), var(--primary-tint), transparent 70%);
		opacity: 0;
		transition: opacity 0.3s;
	}

	.tile::after {
		content: '→';
		position: absolute;
		right: 20px;
		bottom: 18px;
		color: var(--primary);
		font-size: 1.2rem;
		opacity: 0;
		translate: -8px 0;
		transition: opacity 0.25s, translate 0.25s;
	}

	/* `translate`, because the entrance animation owns `transform`. */
	.tile:hover,
	.tile:focus-within {
		translate: 0 -4px;
		border-color: var(--border-gold);
		box-shadow: 0 12px 32px var(--glow);
	}

	.tile:hover::before,
	.tile:focus-within::before {
		opacity: 1;
	}

	.tile:hover::after,
	.tile:focus-within::after {
		opacity: 1;
		translate: 0 0;
	}

	.featured {
		border-color: var(--border-gold);
	}

	.title {
		color: var(--text);
		text-decoration: none;
		font-size: 1.05rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	/* Makes the whole card clickable while the link keeps a clean name. */
	.title::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.title:focus-visible {
		outline: none;
	}

	.title:focus-visible::after {
		outline: 2px solid var(--primary);
		outline-offset: -4px;
		border-radius: var(--r-card);
	}

	.main-chip {
		padding: 4px 10px;
		border: 1px solid var(--border-gold);
		border-radius: 999px;
		color: var(--primary);
		font-size: 0.75rem;
		font-weight: 700;
	}

	.live {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	/* Sits above the card-wide link so the ID can still be selected. */
	.id {
		position: relative;
		z-index: 1;
		justify-self: start;
		padding-right: 36px;
		font-family: ui-monospace, monospace;
		overflow-wrap: anywhere;
	}

	.empty {
		justify-items: center;
		text-align: center;
		padding-block: 48px;
	}

	.empty-mark {
		color: var(--primary);
		font-size: 2.4rem;
		animation: float 3s ease-in-out infinite;
	}

	@keyframes float {
		50% {
			transform: translateY(-8px) rotate(12deg);
		}
	}
</style>
