<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import CopyButton from '../../lib/ui/CopyButton.svelte';
	import QrCode from '../../lib/ui/QrCode.svelte';
	import type { PageData } from './$types';

	type Status = {
		configured: boolean;
		enabled: boolean;
		linkedDevice: boolean;
		pairingAvailable: boolean;
	} | null;

	type Enrolment = { uri: string; secret: string };

	type FormState =
		| null
		| {
				message?: string;
				upgraded?: boolean;
				totp?: Enrolment | true;
				emailSent?: boolean;
				email?: string;
				emailVerified?: boolean;
				recoveryCode?: string;
		  };

	let { data, form }: { data: PageData; form: FormState } = $props();

	let pending = $state('');
	let reveal = $state(false);

	// Email setup keeps the address typed even when the server asks for the code.
	let email = $state('');
	let emailCode = $state('');
	let totpCode = $state('');
	let code = $state('');

	const message = $derived(form?.message ?? null);
	const isEnrolment = (value: unknown): value is Enrolment =>
		typeof value === 'object' && value !== null && 'secret' in value;

	// A wrong code answers with `totp: true`, not the key. Keep the key already shown,
	// otherwise it vanishes and the owner has to start over.
	let latched = $state<Enrolment | null>(null);
	const fromForm = $derived.by(() => {
		const value = form?.totp;
		return isEnrolment(value) ? value : null;
	});
	const totp = $derived(fromForm ?? latched);

	$effect(() => {
		if (fromForm) latched = fromForm;
		else if (form?.upgraded) latched = null;
	});
	const recoveryCode = $derived(form?.recoveryCode ?? null);

	// ---- WhatsApp: the same public Platform routes the owner page used. ----
	let whatsapp = $state<Status>(untrack(() => data.whatsapp));
	let whatsappError = $state<string | null>(null);
	let pairing = $state(false);
	let qrPng = $state<string | null>(null);
	let pairingTimer: ReturnType<typeof setTimeout> | undefined;
	let consent = $state(false);
	let optOut = $state(false);

	$effect(() => {
		whatsapp = data.whatsapp;
	});

	const tenantPath = $derived(`/v1/tenants/${encodeURIComponent(data.tenantId)}`);

	async function callPlatform(path: string, method: string, body?: unknown): Promise<Record<string, unknown> | null> {
		whatsappError = null;
		const res = await fetch(path, {
			method,
			cache: 'no-store',
			headers: body ? { 'Content-Type': 'application/json' } : undefined,
			body: body ? JSON.stringify(body) : undefined
		});
		if (!res.ok) {
			whatsappError =
				res.status === 403
					? 'Finish securing your account first (email + authenticator).'
					: res.status === 409
						? 'Link a WhatsApp sender before turning order updates on.'
						: 'That change was not accepted. Try again in a moment.';
			return null;
		}
		return res.status === 204 ? {} : ((await res.json().catch(() => ({}))) as Record<string, unknown>);
	}

	const statusOf = (raw: Record<string, unknown> | null): Status =>
		raw
			? {
					configured: raw.configured === true,
					enabled: raw.enabled === true,
					linkedDevice: raw.linked_device === true,
					pairingAvailable: raw.pairing_available === true
				}
			: null;

	async function enable() {
		pending = 'whatsapp';
		const body = { enabled: true, transactional_consent: consent, opt_out_policy: optOut };
		const raw = await callPlatform(tenantPath + '/whatsapp', 'PUT', body);
		if (raw) whatsapp = statusOf(raw) ?? whatsapp;
		pending = '';
	}

	async function disable() {
		pending = 'whatsapp';
		const raw = await callPlatform(tenantPath + '/whatsapp', 'PUT', { enabled: false });
		if (raw) whatsapp = statusOf(raw) ?? whatsapp;
		pending = '';
	}

	async function startPairing() {
		pending = 'pairing';
		whatsappError = null;
		const raw = await callPlatform(tenantPath + '/whatsapp/pairing', 'POST', {
			transactional_consent: consent,
			opt_out_policy: optOut
		});
		pending = '';
		if (!raw) return;
		pairing = true;
		qrPng = typeof raw.qr_png === 'string' ? raw.qr_png : null;
		pollPairing();
	}

	function pollPairing() {
		clearTimeout(pairingTimer);
		pairingTimer = setTimeout(async () => {
			if (!pairing) return;
			const res = await fetch(tenantPath + '/whatsapp/pairing', { cache: 'no-store' });
			if (!res.ok) {
				stopPairing();
				whatsappError = 'Could not check pairing. Try again.';
				return;
			}
			const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
			if (raw.state === 'pairing') {
				if (typeof raw.qr_png === 'string') qrPng = raw.qr_png;
				pollPairing();
				return;
			}
			stopPairing();
			await invalidateAll();
		}, 1500);
	}

	function stopPairing() {
		pairing = false;
		qrPng = null;
		clearTimeout(pairingTimer);
	}

	async function unlink() {
		pending = 'whatsapp';
		const raw = await callPlatform(tenantPath + '/whatsapp/pairing', 'DELETE');
		if (raw) {
			stopPairing();
			await invalidateAll();
		}
		pending = '';
	}

	$effect(() => () => clearTimeout(pairingTimer));
</script>

<svelte:head><title>Account security · Portal</title></svelte:head>

<header class="enter">
	<a class="hint" href="/shops">← My shops</a>
	<h2>Account security</h2>
	{#if data.businessName}<p class="muted">{data.businessName}</p>{/if}
	<p class="badge" class:ok={data.mfa} class:warn={!data.mfa}>
		<i class="dot"></i>{data.mfa ? 'Protected with MFA' : 'Password only'}
	</p>
</header>

{#if message}<p class="banner" role="status">{message}</p>{/if}

{#if !data.mfa}
	<section class="card gate enter" style="--i: 1">
		<h3>Finish securing your account</h3>
		<p class="muted">
			Adding shops, claim codes, linked devices and WhatsApp all need an account protected by an
			authenticator app. It takes two minutes.
		</p>
	</section>
{/if}

<div class="stack">
	<!-- Email verification -->
	<section class="card enter" style="--i: 2">
		<h3>Email</h3>
		{#if data.emailVerificationRequired}
			<p class="muted">Verify an email so you can enroll an authenticator and recover your password.</p>
			{#if !form?.emailSent}
				<form
					method="POST"
					action="?/emailStart"
					use:enhance={() => {
						pending = 'email';
						return async ({ update }) => {
							await update();
							pending = '';
						};
					}}
				>
					<div class="field">
						<label for="acct-email">Email address</label>
						<input class="input" id="acct-email" name="email" type="email" autocomplete="email" bind:value={email} required />
					</div>
					<button class="btn primary" disabled={pending === 'email'}>
						{pending === 'email' ? 'Sending…' : 'Send verification code'}
					</button>
				</form>
			{:else}
				<form
					method="POST"
					action="?/emailConfirm"
					use:enhance={() => {
						pending = 'email';
						return async ({ update }) => {
							await update();
							pending = '';
							emailCode = '';
						};
					}}
				>
					<div class="field">
						<label for="acct-email-code">Verification code</label>
						<input
							class="input totp"
							id="acct-email-code"
							name="code"
							inputmode="numeric"
							autocomplete="one-time-code"
							maxlength="6"
							bind:value={emailCode}
							required
						/>
						<span class="hint">Sent to {form?.email ?? 'your inbox'}.</span>
					</div>
					<button class="btn primary" disabled={pending === 'email'}>
						{pending === 'email' ? 'Checking…' : 'Verify email'}
					</button>
				</form>
			{/if}
		{:else}
			<p class="muted">
				{#if data.mfa}Your email is verified. It can receive password-recovery codes.{:else}Your email is verified. Enroll an authenticator next.{/if}
			</p>
		{/if}
	</section>

	<!-- Authenticator -->
	<section class="card enter" style="--i: 3">
		<h3>Authenticator app</h3>
		{#if data.mfa}
			<p class="muted">An authenticator app protects this account. Sign-ins ask for its 6-digit code.</p>
		{:else if data.emailVerificationRequired}
			<p class="muted">Verify your email above, then come back to enroll an authenticator.</p>
		{:else if totp}
			<p class="muted">Open your authenticator app and scan this code. Then enter the 6-digit code it shows.</p>
			<QrCode value={totp.uri} label="Authenticator setup QR code" />
			<p class="hint">Cannot scan? Type this key into your app instead.</p>
			<div class="secret">
				<code>{totp.secret}</code>
				<CopyButton value={totp.secret} label="Copy key" />
			</div>
			<p class="hint">Or open <a href={totp.uri}>the setup link</a> on the device with your authenticator.</p>
			<form
				method="POST"
				action="?/totpConfirm"
				use:enhance={() => {
					pending = 'totp';
					return async ({ update }) => {
						await update();
						pending = '';
						totpCode = '';
					};
				}}
			>
				<div class="field">
					<label for="acct-totp">6-digit code</label>
					<input
						class="input totp"
						id="acct-totp"
						name="code"
						inputmode="numeric"
						autocomplete="one-time-code"
						maxlength="6"
						bind:value={totpCode}
						required
					/>
				</div>
				<button class="btn primary" disabled={pending === 'totp'}>
					{pending === 'totp' ? 'Enabling…' : 'Enable authenticator'}
				</button>
			</form>
		{:else}
			<form method="POST" action="?/totpStart" use:enhance>
				<button class="btn primary">Set up authenticator</button>
			</form>
		{/if}
	</section>

	<!-- Recovery code -->
	<section class="card enter" style="--i: 4">
		<h3>Recovery code</h3>
		{#if recoveryCode}
			<p class="muted">Write this down. It is shown once and replaces any earlier recovery code.</p>
			<div class="secret"><code>{recoveryCode}</code><CopyButton value={recoveryCode} label="Copy recovery code" /></div>
		{:else}
			<p class="muted">
				A recovery code is the second proof for email password recovery. It needs an authenticator-protected account.
			</p>
			<form method="POST" action="?/recoveryCode" use:enhance>
				<button class="btn" disabled={!data.mfa || pending === 'recovery'}>
					{recoveryCode ? 'Generate a new code' : 'Create recovery code'}
				</button>
			</form>
			{#if !data.mfa}<span class="hint">Available after you enable your authenticator.</span>{/if}
		{/if}
	</section>

	<!-- WhatsApp -->
	<section class="card enter" style="--i: 5">
		<h3>WhatsApp order updates</h3>
		{#if !data.mfa}
			<p class="muted">Enable your authenticator to manage WhatsApp for this business.</p>
		{:else if whatsappError}
			<p class="banner" role="alert">{whatsappError}</p>
		{:else if pairing}
			<p class="muted">On the shop phone, open WhatsApp → Linked devices → Link a device and scan this code.</p>
			{#if qrPng}
				<img class="qr" src={`data:image/png;base64,${qrPng}`} alt="WhatsApp pairing QR code" />
			{:else}
				<p class="hint">Waiting for WhatsApp…</p>
			{/if}
			<div class="row">
				<button class="btn" onclick={stopPairing}>Cancel</button>
			</div>
		{:else if whatsapp?.configured}
			<p class="muted">
				{whatsapp.enabled
					? 'Order updates are on for every shop.'
					: 'WhatsApp is linked. Order updates are paused.'}
			</p>
			<div class="row">
				{#if whatsapp.enabled}
					<button class="btn" onclick={disable} disabled={pending === 'whatsapp'}>Pause order updates</button>
				{:else}
					<button class="btn primary" onclick={enable} disabled={pending === 'whatsapp'}>Enable order updates</button>
				{/if}
				{#if whatsapp.pairingAvailable}<button class="btn" onclick={unlink} disabled={pending === 'whatsapp'}>Unlink WhatsApp</button>{/if}
			</div>
		{:else if whatsapp?.pairingAvailable}
			<p class="muted">Link the shop's WhatsApp number to send order updates to customers who opt in.</p>
			<label class="check"><input type="checkbox" bind:checked={consent} /> Customers agreed to transactional messages</label>
			<label class="check"><input type="checkbox" bind:checked={optOut} /> We honour opt-outs</label>
			<button class="btn primary" onclick={startPairing} disabled={pending === 'pairing' || !consent || !optOut}>
				{pending === 'pairing' ? 'Starting…' : 'Link WhatsApp'}
			</button>
		{:else}
			<p class="muted">WhatsApp linking is not available for this business. Check again later.</p>
		{/if}
	</section>
</div>

<style>
	.stack {
		display: grid;
		gap: 16px;
		margin-top: 16px;
	}
	.gate {
		border-color: var(--border-gold);
	}
	.field {
		display: grid;
		gap: 6px;
		margin-bottom: 12px;
	}
	.field label {
		font-weight: 600;
	}
	.totp {
		letter-spacing: 0.4em;
		font-variant-numeric: tabular-nums;
		max-width: 12ch;
	}
	.secret {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		margin: 12px 0;
	}
	.secret code {
		font-size: 1.1rem;
		letter-spacing: 0.12em;
		padding: 8px 12px;
		border-radius: var(--r-control);
		background: var(--alt);
		border: 1px solid var(--border);
	}
	.qr {
		width: 220px;
		height: 220px;
		image-rendering: pixelated;
		background: #fff;
		padding: 8px;
		border-radius: 12px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 8px 0;
	}
</style>
