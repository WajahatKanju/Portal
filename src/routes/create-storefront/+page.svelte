<script lang="ts">
	import { tick } from 'svelte';
	import { MAX_NAME_LENGTH, normalizeHost, previewSlug, safeWebUrl, validateDraft, type ShopDraft } from '../../lib/shop/domain';
	import { createShop, explain } from '../../lib/shop/gateway';
	import { saveShop } from '../../lib/shop/registry';
	import CopyButton from '../../lib/ui/CopyButton.svelte';
	import StorefrontPreview from '../../lib/ui/StorefrontPreview.svelte';

	const emptyDraft = (): ShopDraft => ({ name: '', domainType: 'subdomain', customDomain: '' });

	// Fixed pattern, not random: keeps the celebration identical across renders and tests.
	const confetti = Array.from({ length: 14 }, (_, id) => {
		const angle = (id / 14) * Math.PI * 2;
		const distance = 70 + ((id * 37) % 60);
		return {
			id,
			style: `--x:${Math.round(Math.cos(angle) * distance)}px;--y:${Math.round(Math.sin(angle) * distance - 40)}px;--r:${(id * 47) % 360}deg;--c:${id % 2 ? 'var(--primary)' : 'var(--success)'};--d:${(id % 5) * 40}ms`
		};
	});

	let draft = $state(emptyDraft());
	let attempted = $state(false);
	let loading = $state(false);
	let failure = $state<string | null>(null);
	let created = $state<{ shopId: string; url: string } | null>(null);
	let heading = $state<HTMLHeadingElement>();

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
		if (Object.keys(validateDraft(draft)).length > 0) {
			await tick();
			document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
			return;
		}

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
			await tick();
			heading?.focus();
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
	<section class="card celebrate" aria-labelledby="created-title">
		<span class="burst" aria-hidden="true">
			{#each confetti as piece (piece.id)}<i style={piece.style}></i>{/each}
		</span>
		<span class="check" aria-hidden="true">
			<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg>
		</span>
		<span class="badge ok"><i class="dot"></i>Storefront created</span>
		<h2 id="created-title" tabindex="-1" bind:this={heading}>{draft.name.trim()} is registered.</h2>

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

		<div class="row manage">
			<a class="btn primary" href={`/dashboard/${encodeURIComponent(created.shopId)}`}>Manage your shop</a>
			<button type="button" class="btn" onclick={startOver}>Create another</button>
		</div>
	</section>
{:else}
	<header class="enter">
		<h2>Create your storefront</h2>
		<p class="muted">Two details and you're set.</p>
	</header>

	<div class="split">
		<form class="card enter" style="--i: 1" onsubmit={submit} novalidate>
			{#if failure}<p class="banner" role="alert">{failure}</p>{/if}

			<label class="field">
				Shop or organisation name
				<input
					class="input"
					bind:value={draft.name}
					placeholder="Wajahat's General Store"
					aria-invalid={!!errors.name}
					aria-describedby={errors.name ? 'name-error' : 'name-hint'}
				/>
				{#if errors.name}
					<span class="error" id="name-error">{errors.name}</span>
				{:else}
					<span class="hint" id="name-hint">{[...draft.name.trim()].length}/{MAX_NAME_LENGTH}</span>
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
				<label class="field pop-in">
					Your domain
					<input
						class="input"
						bind:value={draft.customDomain}
						placeholder="www.myshop.com"
						aria-invalid={!!errors.customDomain}
						aria-describedby={errors.customDomain ? 'domain-error' : undefined}
					/>
					{#if errors.customDomain}<span class="error" id="domain-error">{errors.customDomain}</span>{/if}
				</label>
			{/if}

			<button class="btn primary" disabled={loading}>{loading ? 'Creating…' : 'Create storefront'}</button>
		</form>

		<div class="enter" style="--i: 2"><StorefrontPreview name={draft.name} {address} /></div>
	</div>
{/if}
