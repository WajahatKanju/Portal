<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import type { RegisterFlow } from './+page.server';
	import type { PageData } from './$types';

	type Values = { businessName: string; shopName: string; phone: string };
	type FormState =
		| null
		| {
				step?: 'details' | 'verify' | 'activate';
				flow?: RegisterFlow;
				message?: string;
				values?: Values | null;
		  };

	let { data, form }: { data: PageData; form: FormState } = $props();

	const values = $derived(form?.values ?? null);
	const step = $derived(form?.step ?? 'details');
	const flow = $derived(form?.flow ?? null);
	const message = $derived(form?.message ?? null);

	let businessName = $state(untrack(() => values?.businessName ?? ''));
	let shopName = $state(untrack(() => values?.shopName ?? ''));
	let phone = $state(untrack(() => values?.phone ?? ''));
	let code = $state('');
	let password = $state('');
	let reveal = $state(false);
	let pending = $state(false);

	const busy = () => {
		pending = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			pending = false;
		};
	};

	// Keep the form fields in step with a server round-trip that re-renders the page.
	$effect(() => {
		if (values) {
			businessName = values.businessName;
			shopName = values.shopName;
			phone = values.phone;
		}
	});
</script>

<svelte:head><title>Create your account · Portal</title></svelte:head>

<div class="auth-shell">
	<section class="card auth-card" aria-labelledby="reg-title">
		<header>
			<a class="hint" href="/login">← Sign in</a>
			<h1 id="reg-title">Create your business account</h1>
			<p class="muted">
				One account runs every shop. We confirm your WhatsApp number with a 6-digit code.
			</p>
		</header>

		{#if message}<p class="banner" role="status">{message}</p>{/if}

		{#if step === 'details'}
			<form method="POST" action="?/register" use:enhance={busy} novalidate>
				<input type="hidden" name="idempotencyKey" value={data.idempotencyKey} />
				<div class="field">
					<label for="reg-business">Business name</label>
					<input
						class="input"
						id="reg-business"
						name="businessName"
						autocomplete="organization"
						bind:value={businessName}
						required
					/>
				</div>
				<div class="field">
					<label for="reg-shop">First shop name</label>
					<input
						class="input"
						id="reg-shop"
						name="shopName"
						autocomplete="off"
						bind:value={shopName}
						required
					/>
					<span class="hint">You can add more shops later.</span>
				</div>
				<div class="field">
					<label for="reg-phone">WhatsApp number</label>
					<input
						class="input"
						id="reg-phone"
						name="phone"
						type="tel"
						inputmode="tel"
						autocomplete="tel"
						placeholder="0300 1234567"
						bind:value={phone}
						required
					/>
					<span class="hint">Pakistan numbers can be typed with a leading 0.</span>
				</div>
				<button class="btn primary wide" disabled={pending}>{pending ? 'Creating…' : 'Continue'}</button>
			</form>
			<p class="hint">Already have an account? <a href="/login">Sign in</a></p>
		{:else if step === 'verify' && flow}
			<form
				method="POST"
				action="?/complete"
				use:enhance={() => {
					pending = true;
					return async ({ update }) => {
						await update();
						pending = false;
						code = '';
						password = '';
					};
				}}
				novalidate
			>
				<input type="hidden" name="tenantId" value={flow.tenantId} />
				<input type="hidden" name="invitationId" value={flow.invitationId} />
				<input type="hidden" name="setupToken" value={flow.setupToken} />
				<input type="hidden" name="challengeId" value={flow.challengeId} />
				<input type="hidden" name="phone" value={flow.phone} />
				<input type="hidden" name="businessName" value={flow.businessName} />
				<input type="hidden" name="shopName" value={flow.shopName} />
				<input type="hidden" name="deliveryStatus" value={flow.deliveryStatus} />

				<p class="hint">Code sent to <b>{flow.phone}</b> on WhatsApp.</p>
				<div class="field">
					<label for="reg-code">6-digit code</label>
					<input
						class="input totp"
						id="reg-code"
						name="code"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="6"
						bind:value={code}
						required
					/>
				</div>
				<div class="field">
					<label for="reg-password">Choose a password</label>
					<div class="pw-field">
						<input
							class="input"
							id="reg-password"
							name="password"
							type={reveal ? 'text' : 'password'}
							autocomplete="new-password"
							minlength="12"
							bind:value={password}
							required
						/>
						<button type="button" class="pw-toggle" aria-pressed={reveal} onclick={() => (reveal = !reveal)}>
							{reveal ? 'Hide' : 'Show'}
						</button>
					</div>
					<span class="hint">At least 12 characters. A phrase you remember is best.</span>
				</div>
				<button class="btn primary wide" disabled={pending}>
					{pending ? 'Activating…' : 'Activate my account'}
				</button>
			</form>
			<form method="POST" action="?/resend">
				<input type="hidden" name="tenantId" value={flow.tenantId} />
				<input type="hidden" name="invitationId" value={flow.invitationId} />
				<input type="hidden" name="setupToken" value={flow.setupToken} />
				<input type="hidden" name="challengeId" value={flow.challengeId} />
				<input type="hidden" name="phone" value={flow.phone} />
				<input type="hidden" name="businessName" value={flow.businessName} />
				<input type="hidden" name="shopName" value={flow.shopName} />
				<input type="hidden" name="deliveryStatus" value={flow.deliveryStatus} />
				<button class="link-btn" disabled={pending}>Resend WhatsApp code</button>
			</form>
		{:else if step === 'activate' && flow}
			<form method="POST" action="?/activate">
				<input type="hidden" name="tenantId" value={flow.tenantId} />
				<input type="hidden" name="invitationId" value={flow.invitationId} />
				<input type="hidden" name="setupToken" value={flow.setupToken} />
				<input type="hidden" name="challengeId" value={flow.challengeId} />
				<input type="hidden" name="phone" value={flow.phone} />
				<input type="hidden" name="businessName" value={flow.businessName} />
				<input type="hidden" name="shopName" value={flow.shopName} />
				<input type="hidden" name="deliveryStatus" value={flow.deliveryStatus} />
				<input type="hidden" name="assertion" value={flow.assertion ?? ''} />
				<button class="btn primary wide" disabled={pending}>
					{pending ? 'Finishing…' : 'Finish activation'}
				</button>
			</form>
		{:else}
			<p class="banner" role="alert">This registration step expired. <a href="/register">Start again</a>.</p>
		{/if}
	</section>
</div>

<style>
	.auth-shell {
		display: grid;
		place-items: center;
		padding: 32px 0 64px;
	}
	.auth-card {
		width: min(460px, 100%);
		display: grid;
		gap: 18px;
	}
	.auth-card h1 {
		margin: 6px 0 0;
		font-size: 1.5rem;
	}
	.auth-card header p {
		margin: 6px 0 0;
	}
	.field {
		display: grid;
		gap: 6px;
	}
	.field label {
		font-weight: 600;
	}
	.pw-field {
		display: flex;
		gap: 8px;
	}
	.pw-field .input {
		flex: 1;
	}
	.pw-toggle {
		border: 1px solid var(--border);
		background: var(--alt);
		color: var(--text-2);
		border-radius: var(--r-control);
		padding: 0 12px;
	}
	.totp {
		letter-spacing: 0.4em;
		font-variant-numeric: tabular-nums;
		max-width: 12ch;
	}
	.wide {
		width: 100%;
		justify-content: center;
	}
</style>
