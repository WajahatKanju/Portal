<script lang="ts">
	import { tick } from 'svelte';
	import { maskPhone } from '../../auth/phone';
	import type { IamClient, SignedIn } from '../client';

	let {
		iam,
		phone,
		tenantId,
		onsignedin,
		onchange
	}: {
		iam: IamClient;
		/** E.164, already normalised by the phone step. */
		phone: string;
		tenantId: string;
		onsignedin: (signed: SignedIn) => void;
		onchange: () => void;
	} = $props();

	let password = $state('');
	let totp = $state('');
	let needTotp = $state(false);
	let reveal = $state(false);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let stepUp = $state(false);
	let busy = $state(false);
	let shaking = $state(false);
	let passwordInput = $state<HTMLInputElement>();
	let totpInput = $state<HTMLInputElement>();

	$effect(() => {
		passwordInput?.focus();
	});

	function onPassword(event: Event) {
		password = (event.currentTarget as HTMLInputElement).value;
		if (error) error = null;
	}

	function onTotp(event: Event) {
		const el = event.currentTarget as HTMLInputElement;
		totp = el.value.replace(/\D/g, '').slice(0, 6);
		if (el.value !== totp) el.value = totp;
		if (error) error = null;
	}

	async function showError(message: string, focus: 'password' | 'totp' = 'password') {
		error = message;
		shaking = false;
		await tick();
		shaking = true;
		(focus === 'totp' ? totpInput : passwordInput)?.focus();
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		error = null;
		notice = null;
		stepUp = false;

		if (!password) {
			await showError('Enter your password.');
			return;
		}
		if (needTotp && !/^\d{6}$/.test(totp)) {
			await showError('Enter the 6-digit code from your authenticator app.', 'totp');
			return;
		}

		busy = true;
		const result = await iam.signIn({ tenantId, phone, password, totpCode: needTotp ? totp : undefined });

		if (result.ok) {
			if (result.value.stepUpRequired) {
				busy = false;
				stepUp = true;
				return;
			}
			onsignedin(result.value); // stays in "Signing you in…" until the page moves on
			return;
		}

		busy = false;
		switch (result.failure.code) {
			case 'authenticator_required':
				needTotp = true;
				notice = result.failure.message;
				await tick();
				totpInput?.focus();
				return;
			case 'invalid_credentials':
				password = '';
				totp = '';
				await showError(result.failure.message);
				return;
			default:
				await showError(result.failure.message);
		}
	}
</script>

<div class="login-step">
	<header>
		<h2 id="login-title">Enter your password</h2>
		<p class="muted">
			Signing in as <strong>{maskPhone(phone)}</strong>.
			<button type="button" class="link-btn" onclick={onchange}>Change number</button>
		</p>
	</header>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}

	<form class="login-form" onsubmit={submit} novalidate>
		<div class="field">
			<label for="login-password">Password</label>
			<div class="pw-field">
				<input
					id="login-password"
					class="input"
					class:shake={shaking && !needTotp}
					name="password"
					type={reveal ? 'text' : 'password'}
					autocomplete="current-password"
					bind:this={passwordInput}
					value={password}
					oninput={onPassword}
					onanimationend={() => (shaking = false)}
					aria-invalid={!!error}
					aria-describedby={error ? 'login-error' : undefined}
				/>
				<button type="button" class="pw-toggle" aria-pressed={reveal} onclick={() => (reveal = !reveal)}>
					{reveal ? 'Hide' : 'Show'}
				</button>
			</div>
		</div>

		{#if needTotp}
			<div class="field">
				<label for="login-totp">Authenticator code</label>
				<input
					id="login-totp"
					class="input totp"
					class:shake={shaking}
					name="totp"
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength="6"
					placeholder="······"
					bind:this={totpInput}
					value={totp}
					oninput={onTotp}
					onanimationend={() => (shaking = false)}
					aria-invalid={!!error}
					aria-describedby={error ? 'login-error' : 'totp-hint'}
				/>
				<span class="hint" id="totp-hint">The 6-digit code from your authenticator app.</span>
			</div>
		{/if}

		{#if error}<p class="error" id="login-error" role="alert">{error}</p>{/if}
		{#if stepUp}
			<p class="error" role="alert">
				This sign-in needs an extra security step. Finish it on the <a href="/pos" data-sveltekit-reload>owner page</a>, then come back.
			</p>
		{/if}

		<button class="btn primary" disabled={busy}>{busy ? 'Signing you in…' : 'Sign in'}</button>
	</form>

	<div class="row">
		<a class="link-btn" href="/pos" data-sveltekit-reload>Forgot password?</a>
	</div>
</div>
