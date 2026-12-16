<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { AuthApi } from '../../auth/client';
	import { maskPhone, normalizePhone } from '../../auth/phone';
	import PhoneStep from '../../auth/ui/PhoneStep.svelte';
	import '../../auth/ui/login.css';
	import { createIamClient, type IamClient, type SignedIn } from '../client';

	let {
		iam = createIamClient(),
		onsuccess,
		initialPhone = ''
	}: { iam?: IamClient; onsuccess: (signed: SignedIn) => void; initialPhone?: string } = $props();

	let phone = $state(untrack(() => initialPhone));
	let password = $state('');
	let totp = $state('');
	let remember = $state(false);
	// Shown only where the edge can keep a session for 24 hours (PUBLIC_IAM_REMEMBER=1 at build time).
	const canRemember = import.meta.env.PUBLIC_IAM_REMEMBER === '1';
	let needTotp = $state(false);
	let reveal = $state(false);
	let error = $state<string | null>(null);
	let stepUp = $state(false);
	let totpInput = $state<HTMLInputElement>();
	let signed: SignedIn | null = null;

	// A different number may belong to an account without an authenticator.
	$effect(() => {
		void phone;
		needTotp = false;
		totp = '';
	});

	/**
	 * PhoneStep calls this on submit. It reports phone problems under the phone field;
	 * password and code problems are shown beside their own fields, so those return ok.
	 * The owner never sees the tenant: it is looked up from the number.
	 */
	const form: Pick<AuthApi, 'sendCode'> = {
		async sendCode(raw) {
			signed = null;
			error = null;
			stepUp = false;
			const e164 = normalizePhone(raw);
			if (!e164) {
				return { ok: false, failure: { code: 'invalid_phone', message: 'Enter a valid mobile number, like 0300 1234567.' } };
			}
			const done = { ok: true as const, value: { phone: e164, maskedPhone: maskPhone(e164), resendInSec: 0 } };
			if (!password) {
				error = 'Enter your password.';
				return done;
			}
			if (needTotp && !/^\d{6}$/.test(totp)) {
				error = 'Enter the 6-digit code from your authenticator app.';
				return done;
			}

			const found = await iam.tenantByPhone(e164);
			if (!found.ok) return { ok: false, failure: found.failure };

			const result = await iam.signIn({
				tenantId: found.value.tenantId,
				phone: e164,
				password,
				totpCode: needTotp ? totp : undefined,
				remember: canRemember && remember
			});
			if (result.ok) {
				if (result.value.stepUpRequired) stepUp = true;
				else signed = result.value;
				return done;
			}
			if (result.failure.code === 'authenticator_required') {
				needTotp = true;
				await tick();
				setTimeout(() => totpInput?.focus());
				return done;
			}
			if (result.failure.code === 'invalid_credentials') {
				password = '';
				totp = '';
			}
			error = result.failure.message;
			return done;
		}
	};
</script>

<div class="login-wrap">
	<section class="card login-card" aria-labelledby="login-title">
		<PhoneStep
			api={form}
			bind:value={phone}
			subtitle="Enter your mobile number and password."
			submitLabel="Sign in"
			busyLabel="Signing you in…"
			onsent={() => signed && onsuccess(signed)}
		>
			<div class="field">
				<label for="login-password">Password</label>
				<div class="pw-field">
					<input
						id="login-password"
						class="input"
						name="password"
						type={reveal ? 'text' : 'password'}
						autocomplete="current-password"
						bind:value={password}
						oninput={() => (error = null)}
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
						name="totp"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="6"
						bind:this={totpInput}
						bind:value={totp}
						oninput={() => (error = null)}
					/>
					<span class="hint">The 6-digit code from your authenticator app.</span>
				</div>
			{/if}

			{#if canRemember}
				<label class="remember">
					<input type="checkbox" name="remember" bind:checked={remember} />
					Keep me signed in for 24 hours
				</label>
			{/if}

			{#if error}<p class="error" role="alert">{error}</p>{/if}
			{#if stepUp}
				<p class="error" role="alert">
					This sign-in needs an extra security step. Finish it on the <a href="/pos" data-sveltekit-reload>owner page</a>, then come back.
				</p>
			{/if}
		</PhoneStep>
		<div class="row spread">
			<a class="link-btn" href="/recover">Forgot password?</a>
			<a class="link-btn" href="/register">Create an account</a>
		</div>
	</section>
</div>
