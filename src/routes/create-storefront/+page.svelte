<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import {
		MAX_NAME_LENGTH,
		normalizeHost,
		previewSlug,
		validateDraft,
		type DomainType,
		type DraftErrors,
		type ShopDraft
	} from '../../lib/shop/domain';
	import ShopPreviewCard from '../../lib/ui/ShopPreviewCard.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Start from what the server sent back (no-JS fallback); after that the fields are the source of truth.
	const initial = untrack(() => form?.values ?? null);
	let name = $state(initial?.name ?? '');
	let domainType = $state<DomainType>(initial?.domainType ?? 'subdomain');
	let customDomain = $state(initial?.customDomain ?? '');

	let key = $state(untrack(() => data.idempotencyKey));
	let attempted = $state(untrack(() => form != null));
	let pending = $state(false);
	let dismissed = $state(false);
	let submitted = false;

	const RING = 2 * Math.PI * 9;

	const draft: ShopDraft = $derived({ name, domainType, customDomain });
	const errors: DraftErrors = $derived(attempted ? validateDraft(draft) : {});
	const length = $derived([...name.trim()].length);
	const ratio = $derived(Math.min(length / MAX_NAME_LENGTH, 1));
	const message = $derived(pending || dismissed ? null : (form?.message ?? null));
	const slug = $derived(previewSlug(name));
	const host = $derived(normalizeHost(customDomain));

	const perks = [
		'Your own storefront address',
		'A one-time claim code to connect your POS',
		'Sales and WhatsApp messages in one place'
	];

	/**
	 * A retry with the same details must reuse the idempotency key (a timed-out request may have created the
	 * shop, and the same key makes Platform answer with that shop instead of making a second one). Changed
	 * details are a different request, so they get a fresh key.
	 */
	function edited() {
		dismissed = true;
		if (submitted) {
			submitted = false;
			key = globalThis.crypto?.randomUUID?.() ?? key;
		}
	}

	const onSubmit = ({ cancel }: { cancel: () => void }) => {
		attempted = true;
		dismissed = false;
		if (Object.keys(validateDraft(draft)).length > 0) {
			cancel();
			void tick().then(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
			return;
		}
		pending = true;
		submitted = true;
		return async ({ update }: { update: (options?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			pending = false;
		};
	};
</script>

<svelte:head><title>Create storefront · Portal</title></svelte:head>

<div class="cs-stage">
	<div class="cs-aurora" aria-hidden="true"><i class="o1"></i><i class="o2"></i></div>

	<header class="cs-head enter">
		<h2>Create your storefront</h2>
		<p class="muted">Two details and you're set. On the next screen you can connect your POS with a one-time code.</p>
	</header>

	<div class="cs-grid">
		<form
			class="card cs-form enter"
			style="--i: 1"
			method="POST"
			action="?/create"
			use:enhance={onSubmit}
			novalidate
			aria-busy={pending}
		>
			{#if pending}<span class="cs-bar" aria-hidden="true"></span>{/if}

			{#key message}
				{#if message}<p class="banner cs-banner" role="alert">{message}</p>{/if}
			{/key}

			<input type="hidden" name="idempotencyKey" value={key} />

			<div class="cs-field">
				<div class="cs-labelrow">
					<label for="cs-name">Shop or organisation name</label>
					<span class="cs-count hint" id="cs-name-hint" class:over={ratio > 0.9}>
						{length}/{MAX_NAME_LENGTH}
						<svg class="cs-ring" viewBox="0 0 22 22" aria-hidden="true">
							<circle class="track" cx="11" cy="11" r="9" />
							<circle
								class="prog"
								cx="11"
								cy="11"
								r="9"
								transform="rotate(-90 11 11)"
								stroke-dasharray={RING}
								stroke-dashoffset={RING * (1 - ratio)}
							/>
						</svg>
					</span>
				</div>
				<input
					class="input"
					id="cs-name"
					name="name"
					autocomplete="organization"
					placeholder="Wajahat's General Store"
					bind:value={name}
					oninput={edited}
					aria-invalid={!!errors.name}
					aria-describedby={errors.name ? 'cs-name-error' : 'cs-name-hint'}
				/>
				{#if errors.name}<span class="error cs-rise" id="cs-name-error">{errors.name}</span>{/if}
			</div>

			<fieldset class="cs-address">
				<legend>Address</legend>
				<div class="cs-seg" data-active={domainType}>
					<span class="cs-thumb" aria-hidden="true"></span>
					<label class="cs-opt">
						<input type="radio" name="domainType" value="subdomain" bind:group={domainType} onchange={edited} />
						<span class="cs-opt-text">
							<strong>Subdomain</strong>
							<span class="hint">Ready without any DNS work</span>
						</span>
					</label>
					<label class="cs-opt">
						<input type="radio" name="domainType" value="custom" bind:group={domainType} onchange={edited} />
						<span class="cs-opt-text">
							<strong>Custom domain</strong>
							<span class="hint">Use a domain you own</span>
						</span>
					</label>
				</div>
			</fieldset>

			{#if domainType === 'custom'}
				<div class="cs-field cs-rise">
					<label for="cs-domain">Your domain</label>
					<input
						class="input"
						id="cs-domain"
						name="customDomain"
						placeholder="www.myshop.com"
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						bind:value={customDomain}
						oninput={edited}
						aria-invalid={!!errors.customDomain}
						aria-describedby={errors.customDomain ? 'cs-domain-error' : 'cs-domain-hint'}
					/>
					{#if errors.customDomain}
						<span class="error cs-rise" id="cs-domain-error">{errors.customDomain}</span>
					{:else}
						<span class="hint" id="cs-domain-hint">Without https:// or a path.</span>
					{/if}
				</div>
			{/if}

			<button class="btn primary cs-submit" disabled={pending}>
				{#if pending}<i class="cs-spin" aria-hidden="true"></i>{/if}{pending ? 'Creating…' : 'Create storefront'}
			</button>
		</form>

		<aside class="cs-side enter" style="--i: 2" aria-label="Preview and benefits">
			<ShopPreviewCard {name} {slug} custom={domainType === 'custom'} {host} />

			<section class="card cs-perks">
				<h3>What you get</h3>
				<ul>
					{#each perks as perk, n (perk)}
						<li style={`--n:${n}`}>
							<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" /><path d="M6 10.5l2.8 2.8L14 8" /></svg>
							<span>{perk}</span>
						</li>
					{/each}
				</ul>
			</section>
		</aside>
	</div>
</div>

<style>
	.cs-stage {
		position: relative;
		isolation: isolate;
		display: grid;
		gap: 24px;
	}
	.cs-aurora {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		border-radius: 28px;
	}
	.cs-aurora i {
		position: absolute;
		border-radius: 50%;
		filter: blur(64px);
		animation: cs-drift 18s ease-in-out infinite alternate;
	}
	.o1 {
		width: 340px;
		height: 340px;
		right: -60px;
		top: -90px;
		background: var(--primary, #c9a227);
		opacity: 0.22;
	}
	.o2 {
		width: 300px;
		height: 300px;
		left: 8%;
		bottom: -140px;
		background: var(--success, #2fb36d);
		opacity: 0.16;
		animation-duration: 24s;
		animation-delay: -8s;
	}
	@media (max-width: 899px) {
		.cs-aurora i {
			opacity: 0.1;
		}
	}

	.cs-head h2 {
		margin: 0 0 6px;
	}
	.cs-head p {
		margin: 0;
	}

	.cs-grid {
		display: grid;
		gap: 24px;
		grid-template-columns: minmax(0, 1fr);
	}
	@media (min-width: 900px) {
		.cs-grid {
			grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
			align-items: start;
		}
		.cs-side {
			position: sticky;
			top: 88px;
		}
	}
	.cs-side {
		display: grid;
		gap: 16px;
	}

	.cs-form {
		position: relative;
		overflow: hidden;
		display: grid;
		gap: 20px;
	}
	.cs-bar {
		position: absolute;
		inset: 0 0 auto 0;
		height: 3px;
		background: linear-gradient(90deg, transparent, var(--primary, #c9a227), transparent);
		background-size: 50% 100%;
		background-repeat: no-repeat;
		animation: cs-bar 1.1s ease-in-out infinite;
	}
	.cs-banner {
		margin: 0;
		animation: cs-shake 0.45s;
	}

	.cs-field {
		display: grid;
		gap: 6px;
	}
	.cs-field label,
	.cs-address legend {
		font-weight: 600;
	}
	.cs-labelrow {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.cs-count {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.cs-ring {
		width: 22px;
		height: 22px;
	}
	.cs-ring circle {
		fill: none;
		stroke-width: 2.5;
	}
	.cs-ring .track {
		stroke: color-mix(in srgb, currentColor 16%, transparent);
	}
	.cs-ring .prog {
		stroke: var(--primary, #c9a227);
		stroke-linecap: round;
		transition: stroke-dashoffset 0.25s ease, stroke 0.25s;
	}
	.cs-count.over .prog {
		stroke: var(--danger, #e5484d);
	}

	.cs-address {
		border: 0;
		margin: 0;
		padding: 0;
		min-width: 0;
		display: grid;
		gap: 8px;
	}
	.cs-address legend {
		padding: 0;
		margin-bottom: 8px;
	}
	.cs-seg {
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		padding: 4px;
		border-radius: 14px;
		border: 1px solid color-mix(in srgb, currentColor 16%, transparent);
	}
	.cs-thumb {
		position: absolute;
		top: 4px;
		bottom: 4px;
		left: 4px;
		width: calc(50% - 4px);
		border-radius: 10px;
		background: color-mix(in srgb, var(--primary, #c9a227) 16%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary, #c9a227) 55%, transparent);
		transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.15);
	}
	.cs-seg[data-active='custom'] .cs-thumb {
		transform: translateX(100%);
	}
	.cs-opt {
		position: relative;
		display: grid;
		padding: 12px 14px;
		border-radius: 10px;
		cursor: pointer;
	}
	.cs-opt input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.cs-opt:has(input:focus-visible) {
		outline: 2px solid var(--primary, #c9a227);
		outline-offset: 2px;
	}
	.cs-opt-text {
		display: grid;
		gap: 2px;
	}
	/* Full-strength text colour: the muted hint colour fails contrast in the light theme here. */
	.cs-opt-text .hint {
		color: inherit;
	}
	:global(:root[data-theme='light']) .cs-aurora i {
		opacity: 0.07;
	}

	.cs-submit {
		position: relative;
		overflow: hidden;
		width: 100%;
		min-height: 48px;
	}
	.cs-submit::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
		transform: translateX(-130%) skewX(-20deg);
		transition: transform 0.7s ease;
		pointer-events: none;
	}
	.cs-submit:hover:not(:disabled)::after {
		transform: translateX(130%) skewX(-20deg);
	}
	.cs-spin {
		display: inline-block;
		width: 16px;
		height: 16px;
		margin-right: 8px;
		vertical-align: -3px;
		border-radius: 50%;
		border: 2px solid currentColor;
		border-right-color: transparent;
		animation: cs-spin 0.7s linear infinite;
	}

	.cs-perks h3 {
		margin: 0 0 12px;
	}
	.cs-perks ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.cs-perks li {
		display: flex;
		align-items: center;
		gap: 12px;
		animation: cs-rise 0.45s ease-out both;
		animation-delay: calc(0.25s + var(--n) * 0.12s);
	}
	.cs-perks svg {
		flex: none;
		width: 22px;
		height: 22px;
		fill: color-mix(in srgb, var(--success, #2fb36d) 18%, transparent);
		stroke: var(--success, #2fb36d);
		stroke-width: 1.6;
	}
	.cs-perks svg path {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.cs-rise {
		animation: cs-rise 0.3s ease-out;
	}

	@keyframes cs-rise {
		from { opacity: 0; transform: translateY(8px); }
		to { opacity: 1; transform: none; }
	}
	@keyframes cs-shake {
		0%, 100% { transform: translateX(0); }
		20% { transform: translateX(-6px); }
		40% { transform: translateX(6px); }
		60% { transform: translateX(-4px); }
		80% { transform: translateX(3px); }
	}
	@keyframes cs-spin {
		to { transform: rotate(360deg); }
	}
	@keyframes cs-bar {
		from { background-position: -50% 0; }
		to { background-position: 150% 0; }
	}
	@keyframes cs-drift {
		from { transform: translate(0, 0) scale(1); }
		to { transform: translate(-40px, 30px) scale(1.15); }
	}
	@media (prefers-reduced-motion: reduce) {
		.cs-stage *, .cs-stage {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
