<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { syncStatusLabel } from '../../../../../lib/shop/format';
	import PeriodPicker from '../../../../../lib/ui/PeriodPicker.svelte';
	import Time from '../../../../../lib/ui/Time.svelte';
	import { page } from '$app/state';
	import '../../../../../lib/reports/reports.css';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	// The numbers refresh on their own: every 30 s while the tab is visible.
	let refreshing = $state(false);
	let failed = $state(false);
	async function refresh() {
		if (refreshing || document.visibilityState !== 'visible') return;
		refreshing = true;
		try {
			await invalidateAll();
			failed = false;
		} catch {
			failed = true;
		}
		refreshing = false;
	}
	onMount(() => {
		const timer = setInterval(refresh, 30_000);
		const onVisible = () => document.visibilityState === 'visible' && refresh();
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	const feed = $derived(data.feed);
	// Stock is "right now", so a time period means nothing there.
	const showPeriod = $derived(!page.url.pathname.endsWith('/stock'));
</script>

<svelte:head><title>{data.shopName} · Portal</title></svelte:head>

<header class="head enter">
	<div class="who">
		<a class="hint" href="/reports">← All branches</a>
		<h2>{data.shopName}</h2>
		{#if feed}
			<p class="hint">
				<span class="badge" class:ok={feed.status === 'live'} class:warn={feed.status !== 'live'} role="status"><i class="dot"></i>{syncStatusLabel[feed.status]}</span>
				Data as of <Time iso={feed.asOf} /> · POS last seen <Time iso={feed.lastSeenAt} />
			</p>
		{/if}
	</div>
	<div class="tools">
		{#if feed && showPeriod}<PeriodPicker />{/if}
		<button class="refresh" type="button" onclick={refresh} disabled={refreshing} aria-label="Refresh numbers" title="Refresh numbers"><span class:spin={refreshing} aria-hidden="true">↻</span></button>
	</div>
</header>

{#if failed}<p class="banner" role="alert">Couldn't refresh. Showing the last numbers we had.</p>{/if}
{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}

{#if data.code === 'mfa_required'}
	<section class="card enter">
		<h3>Sign in with your authenticator</h3>
		<p class="muted">Shop data is only shown to owners who signed in with their authenticator code.</p>
		<a class="btn primary" href="/account">Finish account setup</a>
	</section>
{:else if feed}
	{@render children()}
{:else if !data.failure}
	<section class="card"><p class="muted">No data yet for this shop.</p></section>
{/if}

<style>
	.head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; }
	.who { display: grid; gap: 4px; min-width: 0; }
	.tools { display: flex; align-items: center; gap: 8px; max-width: 100%; min-width: 0; }
	.refresh { all: unset; box-sizing: border-box; display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--border); cursor: pointer; font-size: 1.1rem; color: var(--text-2); transition: border-color 0.2s, color 0.2s; }
	.refresh:hover { border-color: var(--border-gold); color: var(--text); }
	.refresh:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
	.refresh:disabled { opacity: 0.5; }
	.spin { display: inline-block; animation: spin 0.9s linear infinite; }
	@keyframes spin { to { transform: rotate(360deg); } }
</style>
