<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';

	type Step = 'phone' | 'phoneCode' | 'email' | 'emailCode' | 'done';
	type FormState =
		| null
		| {
				step?: Step;
				phone?: string;
				challengeId?: string;
				tenantId?: string;
				email?: string;
				values?: { phone: string; email: string } | null;
				message?: string;
		  };

	let { form }: { form: FormState; data: PageData } = $props();

	const step = $derived(form?.step ?? 'phone');
	const message = $derived(form?.message ?? null);
	const values = $derived(form?.values ?? null);

	let phone = $state(untrack(() => values?.phone ?? form?.phone ?? ''));
	let email = $state(untrack(() => values?.email ?? form?.email ?? ''));
	let code = $state('');
	let emailCode = $state('');
	let recoveryCode = $state('');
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
</script>

<svelte:head><title>Reset your password · Portal</title></svelte:head>

<div class="auth-shell">
	<section class="card auth-card" aria-labelledby="rec-title">
		<header>
			<a class="hint" href="/login">← Sign in</a>
			<h1 id="rec-title">Reset your password</h1>
			<p class="muted">
				Recover with the WhatsApp number on the account, or with your verified email and recovery code.
			</p>
		</header>

		{#if message}<p class="banner" role="status">{message}</p>{/if}

		{#if step === 'done'}
			<div class="row">
				<a class="btn primary" href={`/login?reset=1&phone=${encodeURIComponent(form?.phone ?? '')}`}>Sign in</a>
			</div>
		{:else if step === 'phoneCode'}
			<form
				method="POST"
				action="?/phoneComplete"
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
				<input type="hidden" name="phone" value={form?.phone ?? ''} />
				<input type="hidden" name="challengeId" value={form?.challengeId ?? ''} />
				<p class="hint">Code sent to <b>{form?.phone}</b> on WhatsApp.</p>
				<div class="field">
					<label for="rec-code">6-digit code</label>
					<input
						class="input totp"
						id="rec-code"
						name="code"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="6"
						bind:value={code}
						required
					/>
				</div>
				<div class="field">
					<label for="rec-password">New password</label>
					<div class="pw-field">
						<input
							class="input"
							id="rec-password"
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
					<span class="hint">At least 12 characters.</span>
				</div>
				<button class="btn primary wide" disabled={pending}>{pending ? 'Updating…' : 'Set new password'}</button>
			</form>
			<form method="POST" action="?/phoneStart" use:enhance={busy}>
				<input type="hidden" name="phone" value={form?.phone ?? ''} />
				<button class="link-btn" disabled={pending}>Send a new code</button>
			</form>
		{:else if step === 'emailCode'}
			<form
				method="POST"
				action="?/emailComplete"
				use:enhance={() => {
					pending = true;
					return async ({ update }) => {
						await update();
						pending = false;
						emailCode = recoveryCode = password = '';
					};
				}}
				novalidate
			>
				<input type="hidden" name="tenantId" value={form?.tenantId ?? ''} />
				<input type="hidden" name="phone" value={form?.phone ?? ''} />
				<input type="hidden" name="email" value={form?.email ?? ''} />
				<div class="field">
					<label for="rec-email-code">Email code</label>
					<input
						class="input totp"
						id="rec-email-code"
						name="emailCode"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="6"
						bind:value={emailCode}
						required
					/>
					<span class="hint">The 6 digits sent to {form?.email}.</span>
				</div>
				<div class="field">
					<label for="rec-recovery">Recovery code</label>
					<input
						class="input"
						id="rec-recovery"
						name="recoveryCode"
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						bind:value={recoveryCode}
						required
					/>
					<span class="hint">The code you saved when you secured your account.</span>
				</div>
				<div class="field">
					<label for="rec-email-password">New password</label>
					<div class="pw-field">
						<input
							class="input"
							id="rec-email-password"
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
				</div>
				<button class="btn primary wide" disabled={pending}>{pending ? 'Updating…' : 'Set new password'}</button>
			</form>
		{:else if step === 'email'}
			<form method="POST" action="?/emailStart" use:enhance={busy} novalidate>
				<div class="field">
					<label for="rec-phone">WhatsApp number</label>
					<input
						class="input"
						id="rec-phone"
						name="phone"
						type="tel"
						inputmode="tel"
						autocomplete="tel"
						bind:value={phone}
						required
					/>
				</div>
				<div class="field">
					<label for="rec-email">Verified email</label>
					<input
						class="input"
						id="rec-email"
						name="email"
						type="email"
						autocomplete="email"
						bind:value={email}
						required
					/>
				</div>
				<button class="btn primary wide" disabled={pending}>{pending ? 'Sending…' : 'Send email code'}</button>
			</form>
			<button class="link-btn" onclick={() => (window.location.href = '/recover')}>Use WhatsApp instead</button>
		{:else}
			<form method="POST" action="?/phoneStart" use:enhance={busy} novalidate>
				<div class="field">
					<label for="rec-phone">WhatsApp number</label>
					<input
						class="input"
						id="rec-phone"
						name="phone"
						type="tel"
						inputmode="tel"
						autocomplete="tel"
						placeholder="0300 1234567"
						bind:value={phone}
						required
					/>
					<span class="hint">We send a 6-digit code to this number on WhatsApp.</span>
				</div>
				<button class="btn primary wide" disabled={pending}>{pending ? 'Sending…' : 'Send WhatsApp code'}</button>
			</form>
			<div class="row spread">
				<a class="link-btn" href="/recover?email=1">Recover with email</a>
				<a class="link-btn" href="/register">Create an account</a>
			</div>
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
