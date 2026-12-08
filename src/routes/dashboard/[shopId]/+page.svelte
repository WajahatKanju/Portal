<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { initials, safeWebUrl, type SavedShop } from '../../../lib/shop/domain';
	import { explain, fetchShopStatus } from '../../../lib/shop/gateway';
	import { listShops, removeShop, saveShop } from '../../../lib/shop/registry';
	import CopyButton from '../../../lib/ui/CopyButton.svelte';

	type Status = Awaited<ReturnType<typeof fetchShopStatus>>;

	const shopId = $derived(page.params.shopId ?? '');

	let saved = $state<SavedShop | null>(null);
	let status = $state<Status | null>(null);
	let failure = $state<string | null>(null);
	let checkedAt = $state<string | null>(null);

	const name = $derived(saved?.name ?? 'Your shop');
	const storefrontUrl = $derived(status?.storefront_url ?? saved?.storefrontUrl ?? null);

	async function refresh(id: string) {
		try {
			const next = await fetchShopStatus(id);
			if (id !== shopId) return;
			status = next;
			failure = null;
			checkedAt = new Date().toLocaleTimeString();
		} catch (error) {
			if (id === shopId) failure = explain(error);
		}
	}

	$effect(() => {
		const id = shopId;
		saved = listShops().find((s) => s.shopId === id) ?? null;
		status = null;
		failure = null;
		checkedAt = null;
		refresh(id);
		const timer = setInterval(() => refresh(id), 15_000);
		return () => clearInterval(timer);
	});

	function rename() {
		const next = prompt('Display name in this browser', name)?.trim();
		if (!next) return;
		saved = {
			shopId,
			storefrontUrl,
			domainType: saved?.domainType ?? null,
			addedAt: saved?.addedAt ?? new Date().toISOString(),
			name: next
		};
		saveShop(saved);
	}

	async function forget() {
		if (!confirm('Remove this shop from this browser? The storefront itself is not deleted.')) return;
		removeShop(shopId);
		await goto('/dashboard');
	}
</script>

<svelte:head><title>{name} · Portal</title></svelte:head>

<header class="row spread">
	<div class="row">
		<b class="monogram">{initials(name)}</b>
		<h2>{name}</h2>
		{#if status}
			<span class="badge" class:ok={status.linked} class:warn={!status.linked}>
				<i class="dot"></i>{status.linked ? 'POS linked' : 'Waiting for POS'}
			</span>
		{/if}
	</div>
	<div class="row">
		{#if checkedAt}<span class="hint">Checked {checkedAt}</span>{/if}
		<button type="button" class="btn small" onclick={() => refresh(shopId)}>Refresh</button>
	</div>
</header>

{#if failure}<p class="banner" role="alert">{failure}</p>{/if}

<div class="split">
	<section class="card">
		<h3>Storefront</h3>
		{#if storefrontUrl}
			<code class="code">{storefrontUrl}</code>
			<div class="row">
				<CopyButton value={storefrontUrl} label="Copy address" />
				{#if safeWebUrl(storefrontUrl)}
					<a class="btn small" href={safeWebUrl(storefrontUrl)} target="_blank" rel="noopener noreferrer">Open</a>
				{/if}
			</div>
		{:else}
			<p class="muted">No address yet.</p>
		{/if}
		{#if saved?.domainType === 'custom'}
			<p class="hint">Custom domains need DNS verification, which is still a manual step.</p>
		{/if}
	</section>

	<section class="card">
		<h3>Connect your POS</h3>
		<code class="code">{shopId}</code>
		<div class="row"><CopyButton value={shopId} label="Copy Shop ID" /></div>
		<ul class="checklist">
			<li class:done={!!status}>Storefront registered</li>
			<li class:done={!!storefrontUrl}>Address assigned</li>
			<li class:done={status?.linked}>POS linked</li>
		</ul>
	</section>
</div>

<div class="row">
	<button type="button" class="btn small" onclick={rename}>Rename</button>
	<button type="button" class="btn small danger" onclick={forget}>Remove from this browser</button>
</div>
