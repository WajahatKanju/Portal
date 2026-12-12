<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { MAX_NAME_LENGTH, initials, safeWebUrl, type SavedShop } from '../../../../lib/shop/domain';
	import { explain, fetchShopStatus } from '../../../../lib/shop/gateway';
	import { listShops, removeShop, saveShop } from '../../../../lib/shop/registry';
	import CopyButton from '../../../../lib/ui/CopyButton.svelte';

	type Status = Awaited<ReturnType<typeof fetchShopStatus>>;

	const shopId = $derived(page.params.shopId ?? '');

	let saved = $state<SavedShop | null>(null);
	let status = $state<Status | null>(null);
	let failure = $state<string | null>(null);
	let checkedAt = $state<Date | null>(null);
	let refreshing = $state(false);

	let renaming = $state(false);
	let renameValue = $state('');
	let renameInput = $state<HTMLInputElement>();
	let renameButton = $state<HTMLButtonElement>();
	let confirmingRemove = $state(false);
	let cancelRemoveButton = $state<HTMLButtonElement>();

	const name = $derived(saved?.name ?? 'Your shop');
	const storefrontUrl = $derived(status?.storefront_url ?? saved?.storefrontUrl ?? null);
	const loading = $derived(status === null && failure === null);
	const checkedLabel = $derived(
		checkedAt ? checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null
	);

	async function refresh(id: string) {
		refreshing = true;
		try {
			const next = await fetchShopStatus(id);
			if (id !== shopId) return;
			status = next;
			failure = null;
			checkedAt = new Date();
		} catch (error) {
			if (id === shopId) failure = explain(error);
		} finally {
			if (id === shopId) refreshing = false;
		}
	}

	$effect(() => {
		const id = shopId;
		saved = listShops().find((s) => s.shopId === id) ?? null;
		status = null;
		failure = null;
		checkedAt = null;
		renaming = false;
		confirmingRemove = false;
		refresh(id);
		const timer = setInterval(() => refresh(id), 15_000);
		return () => clearInterval(timer);
	});

	async function startRename() {
		renameValue = name;
		renaming = true;
		await tick();
		renameInput?.select();
	}

	async function closeRename() {
		renaming = false;
		await tick();
		renameButton?.focus();
	}

	function saveRename(event: SubmitEvent) {
		event.preventDefault();
		const next = renameValue.trim();
		if (next) {
			saved = {
				shopId,
				storefrontUrl,
				domainType: saved?.domainType ?? null,
				addedAt: saved?.addedAt ?? new Date().toISOString(),
				name: next
			};
			saveShop(saved);
		}
		void closeRename();
	}

	async function askRemove() {
		confirmingRemove = true;
		await tick();
		cancelRemoveButton?.focus();
	}

	async function cancelRemove() {
		confirmingRemove = false;
	}

	async function confirmRemove() {
		removeShop(shopId);
		await goto('/shops');
	}
</script>

<svelte:head><title>{name} · Portal</title></svelte:head>

<header class="row spread enter">
	<div class="row">
		<b class="monogram">{initials(name)}</b>
		{#if renaming}
			<form class="inline-form" onsubmit={saveRename}>
				<label class="sr-only" for="rename-input">Display name in this browser</label>
				<input
					id="rename-input"
					class="input"
					bind:value={renameValue}
					bind:this={renameInput}
					maxlength={MAX_NAME_LENGTH}
					onkeydown={(event) => event.key === 'Escape' && closeRename()}
				/>
				<button class="btn small primary">Save</button>
				<button type="button" class="btn small" onclick={closeRename}>Cancel</button>
			</form>
		{:else}
			<h2>{name}</h2>
		{/if}

		{#if status}
			{#key status.linked}
				<span class="badge pop-in" class:ok={status.linked} class:warn={!status.linked} role="status">
					<i class="dot"></i>{status.linked ? 'POS linked' : 'Waiting for POS'}
				</span>
			{/key}
		{:else if loading}
			<span class="skeleton pill" aria-hidden="true"></span>
			<span class="sr-only" role="status">Loading shop status…</span>
		{/if}
	</div>
	<div class="row">
		<span class="hint checked" class:refreshing>
			<i class="refresh-dot" aria-hidden="true"></i>
			{#if checkedLabel}Checked at {checkedLabel}{:else if refreshing}Checking…{/if}
		</span>
		<button type="button" class="btn small" onclick={() => !refreshing && refresh(shopId)}>Refresh</button>
	</div>
</header>

{#if failure}<p class="banner" role="alert">{failure}</p>{/if}

<div class="split">
	<section class="card enter" style="--i: 1" aria-busy={loading}>
		<h3>Storefront</h3>
		{#if storefrontUrl}
			<code class="code">{storefrontUrl}</code>
			<div class="row">
				<CopyButton value={storefrontUrl} label="Copy address" />
				{#if safeWebUrl(storefrontUrl)}
					<a class="btn small" href={safeWebUrl(storefrontUrl)} target="_blank" rel="noopener noreferrer">Open</a>
				{/if}
			</div>
		{:else if loading}
			<span class="skeleton line" aria-hidden="true"></span>
			<span class="skeleton line short" aria-hidden="true"></span>
		{:else}
			<p class="muted">No address yet.</p>
		{/if}
		{#if saved?.domainType === 'custom'}
			<p class="hint">Custom domains need DNS verification, which is still a manual step.</p>
		{/if}
	</section>

	<section class="card enter" style="--i: 2" aria-busy={loading}>
		<h3>Connect your POS</h3>
		<code class="code">{shopId}</code>
		<div class="row"><CopyButton value={shopId} label="Copy Shop ID" /></div>
		{#if loading}
			<span class="skeleton line" aria-hidden="true"></span>
			<span class="skeleton line short" aria-hidden="true"></span>
		{:else}
			<ul class="checklist">
				<li class:done={!!status}>Storefront registered</li>
				<li class:done={!!storefrontUrl}>Address assigned</li>
				<li class:done={status?.linked}>POS linked</li>
			</ul>
		{/if}
	</section>
</div>

<div class="enter" style="--i: 3">
	{#if confirmingRemove}
		<div
			class="confirm card pop-in"
			role="alertdialog"
			aria-labelledby="remove-title"
			aria-describedby="remove-text"
			tabindex="-1"
			onkeydown={(event) => event.key === 'Escape' && cancelRemove()}
		>
			<strong id="remove-title">Remove this shop from this browser?</strong>
			<p id="remove-text" class="muted">
				The storefront itself is not deleted. You can add it again later with its Shop ID.
			</p>
			<div class="row">
				<button type="button" class="btn small danger" onclick={confirmRemove}>Remove</button>
				<button type="button" class="btn small" bind:this={cancelRemoveButton} onclick={cancelRemove}>Cancel</button>
			</div>
		</div>
	{:else}
		<div class="row">
			<button type="button" class="btn small" bind:this={renameButton} onclick={startRename} disabled={renaming}>Rename</button>
			<button type="button" class="btn small danger" onclick={askRemove}>Remove from this browser</button>
		</div>
	{/if}
</div>

<style>
	.sr-only {
		position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0;
		overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
	}
	.skeleton.pill { width: 8.5rem; height: 28px; border-radius: 999px; }
	.skeleton.line { height: 2.4em; }
	.skeleton.line.short { width: 60%; }
	.inline-form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
	.inline-form .input { width: min(100%, 22ch); min-height: 38px; }
	.checked { display: inline-flex; align-items: center; gap: 8px; }
	.refresh-dot {
		width: 8px; height: 8px; border-radius: 50%; color: var(--primary); background: var(--success);
		opacity: 0.6; transition: opacity 0.3s, background 0.3s;
	}
	.checked.refreshing .refresh-dot { background: var(--primary); opacity: 1; animation: pulse-ring 1s ease-out infinite; }
	.checklist li { transition: color 0.3s; }
	.checklist li.done { color: var(--text); }
	.checklist li.done::before { display: inline-block; animation: pop 0.3s ease-out; }
	.btn.danger:hover:not(:disabled) { border-color: var(--danger); background: var(--danger-tint); }
	.confirm { border-color: var(--danger); }
</style>
