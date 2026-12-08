<script lang="ts">
	import { MAX_NAME_LENGTH, normalizeHost, previewSlug, safeWebUrl, validateDraft, type ShopDraft } from '../../lib/shop/domain';
	import { createShop, explain } from '../../lib/shop/gateway';
	import { saveShop } from '../../lib/shop/registry';
	import CopyButton from '../../lib/ui/CopyButton.svelte';
	import StorefrontPreview from '../../lib/ui/StorefrontPreview.svelte';

	const emptyDraft = (): ShopDraft => ({ name: '', domainType: 'subdomain', customDomain: '' });

	let draft = $state(emptyDraft());
	let attempted = $state(false);
	let loading = $state(false);
	let failure = $state<string | null>(null);
	let created = $state<{ shopId: string; url: string } | null>(null);

	const errors = $derived(attempted ? validateDraft(draft) : {});
	const address = $derived(
		draft.domainType === 'custom'
			? normalizeHost(draft.customDomain) || 'www.myshop.com'
			: `${previewSlug(draft.name)} (subdomain)`
	);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		attempted = true;
		failure = null;
		if (Object.keys(validateDraft(draft)).length > 0) return;

		loading = true;
		try {
			const response = await createShop(draft);
			saveShop({
				shopId: response.shop_id,
				name: draft.name.trim(),
				storefrontUrl: response.storefront_url,
				domainType: draft.domainType,
				addedAt: new Date().toISOString()
			});
			created = { shopId: response.shop_id, url: response.storefront_url };
		} catch (error) {
			failure = explain(error);
		} finally {
			loading = false;
		}
	}

	function startOver() {
		draft = emptyDraft();
		attempted = false;
		created = null;
	}
</script>

<svelte:head><title>Create storefront · Portal</title></svelte:head>

{#if created}
	<section class="card">
		<span class="badge ok"><i class="dot"></i>Storefront created</span>
		<h2>{draft.name.trim()} is registered.</h2>

		<span class="hint">Storefront address</span>
		<code class="code">{created.url}</code>
		<div class="row">
			<CopyButton value={created.url} label="Copy address" />
			{#if safeWebUrl(created.url)}
				<a class="btn small" href={safeWebUrl(created.url)} target="_blank" rel="noopener noreferrer">Open</a>
			{/if}
		</div>

		<span class="hint">Shop ID for your POS</span>
		<code class="code">{created.shopId}</code>
		<div class="row"><CopyButton value={created.shopId} label="Copy Shop ID" /></div>

		<div class="row">
			<a class="btn primary" href={`/dashboard/${encodeURIComponent(created.shopId)}`}>Manage your shop</a>
			<button type="button" class="btn" onclick={startOver}>Create another</button>
		</div>
	</section>
{:else}
	<header>
		<h2>Create your storefront</h2>
		<p class="muted">Two details and you're set.</p>
	</header>

	<div class="split">
		<form class="card" onsubmit={submit} novalidate>
			{#if failure}<p class="banner" role="alert">{failure}</p>{/if}

			<label class="field">
				Shop or organisation name
				<input class="input" bind:value={draft.name} placeholder="Wajahat's General Store" aria-invalid={!!errors.name} />
				{#if errors.name}
					<span class="error">{errors.name}</span>
				{:else}
					<span class="hint">{[...draft.name.trim()].length}/{MAX_NAME_LENGTH}</span>
				{/if}
			</label>

			<fieldset class="choices">
				<legend>Address</legend>
				<label class="choice">
					<input type="radio" bind:group={draft.domainType} value="subdomain" />
					<strong>Subdomain</strong><span class="hint">Ready without any DNS work</span>
				</label>
				<label class="choice">
					<input type="radio" bind:group={draft.domainType} value="custom" />
					<strong>Custom domain</strong><span class="hint">Use a domain you own</span>
				</label>
			</fieldset>

			{#if draft.domainType === 'custom'}
				<label class="field">
					Your domain
					<input class="input" bind:value={draft.customDomain} placeholder="www.myshop.com" aria-invalid={!!errors.customDomain} />
					{#if errors.customDomain}<span class="error">{errors.customDomain}</span>{/if}
				</label>
			{/if}

			<button class="btn primary" disabled={loading}>{loading ? 'Creating…' : 'Create storefront'}</button>
		</form>

		<StorefrontPreview name={draft.name} {address} />
	</div>
{/if}
