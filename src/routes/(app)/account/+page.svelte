<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import CopyButton from '../../../lib/ui/CopyButton.svelte';
	import QrCode from '../../../lib/ui/QrCode.svelte';
	import { isLocalHost } from '../../../lib/dev/local';
	import { watchStatus } from '../../../lib/shop/whatsapp-watch';
	import type { PageData } from './$types';

	type Status = {
		configured: boolean;
		enabled: boolean;
		linkedDevice: boolean;
		needsRelink: boolean;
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

	const isMock = $derived(typeof import.meta.env !== 'undefined' && import.meta.env.DEV && typeof location !== 'undefined' && isLocalHost(location.hostname));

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

	// WhatsApp message queue (mock preview). Shows queued/sent/delivered messages for the main shop.
	let messages: Array<{ eventId: string; orderId: string; kind: string; status: string; recipientHint: string; dispatchedAt: string | null; createdAt: string }> = $state([]);
	let messagesError = $state<string | null>(null);
	let messagesLoaded = $state(false);

	async function fetchMessages() {
		if (!data.mainShopId) return;
		messagesError = null;
		try {
			const res = await fetch(`/__mock/messages/${encodeURIComponent(data.mainShopId)}`, { cache: 'no-store' });
			if (!res.ok) { messagesError = 'Could not load messages.'; return; }
			const body = (await res.json().catch(() => ({}))) as { messages?: unknown[] };
			const raw = Array.isArray(body?.messages) ? body.messages : [];
			messages = raw.map((m: unknown) => {
				const r = m as Record<string, unknown>;
				return {
					eventId: typeof r.eventId === 'string' ? r.eventId : '',
					orderId: typeof r.orderId === 'string' ? r.orderId : '',
					kind: typeof r.kind === 'string' ? r.kind : '',
					status: typeof r.status === 'string' ? r.status : 'unknown',
					recipientHint: typeof r.recipientHint === 'string' ? r.recipientHint : '',
					dispatchedAt: typeof r.dispatchedAt === 'string' ? r.dispatchedAt : null,
					createdAt: typeof r.createdAt === 'string' ? r.createdAt : ''
				};
			});
		} catch {
			messagesError = 'Could not load messages.';
		}
		messagesLoaded = true;
	}

	async function advanceMessage(eventId: string, status: 'sent' | 'delivered' | 'failed') {
		if (!data.mainShopId) return;
		try {
			const res = await fetch(`/__mock/messages/${encodeURIComponent(data.mainShopId)}/advance/${encodeURIComponent(eventId)}/${status}`, { method: 'POST' });
			if (!res.ok) { messagesError = 'Could not update message.'; return; }
			await fetchMessages();
		} catch {
			messagesError = 'Could not update message.';
		}
	}

	async function enqueueTestMessage() {
		if (!data.mainShopId) return;
		messagesError = null;
		try {
			const res = await fetch('/__mock/enqueue', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ shop_id: data.mainShopId, kind: 'order_confirmation', order_id: `ORD-${Date.now()}`, recipient: '+923001234567' })
			});
			if (!res.ok) { messagesError = 'Could not enqueue message.'; return; }
			await fetchMessages();
		} catch {
			messagesError = 'Could not enqueue message.';
		}
	}

	$effect(() => {
		whatsapp = data.whatsapp;
		void fetchMessages();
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
					needsRelink: raw.needs_relink === true,
					pairingAvailable: raw.pairing_available === true
				}
			: null;

	async function readStatus(): Promise<Status> {
		const res = await fetch(tenantPath + '/whatsapp', { cache: 'no-store' });
		return res.ok ? statusOf((await res.json()) as Record<string, unknown>) : null;
	}

	// Notice a removal (or a link made elsewhere) without a page reload.
	$effect(() => {
		if (!data.mfa) return;
		return watchStatus<NonNullable<Status>>({
			read: readStatus,
			apply: (latest) => (whatsapp = latest),
			paused: () => pairing || pending !== ''
		});
	});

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
			if (!pairing) return; // cancelled while waiting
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
			const latest = await readStatus().catch(() => null);
			if (latest && !latest.configured) {
				whatsappError = 'Linking did not finish. The code may have expired, so try again.';
			}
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

	// The server keeps an attempt alive until it is told to drop it.
	async function cancelPairing() {
		await unlink();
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
{#if isMock}
	<p class="banner mock" role="status">Mock preview — this is a local stand-in, not the live server. WhatsApp and TOTP are simulated here.</p>
{/if}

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
		{#if whatsappError}<p class="banner" role="alert">{whatsappError}</p>{/if}
		{#if !data.mfa}
			<p class="muted">Enable your authenticator to manage WhatsApp for this business.</p>
		{:else if pairing}
			<p class="muted">On the shop phone, open WhatsApp → Linked devices → Link a device and scan this code.</p>
			{#if qrPng}
				<img class="qr" src={`data:image/png;base64,${qrPng}`} alt="WhatsApp pairing QR code" />
			{:else}
				<p class="hint">Waiting for WhatsApp…</p>
			{/if}
			<div class="row">
				<button class="btn" onclick={cancelPairing}>Cancel</button>
			</div>
		{:else if whatsapp?.configured}
			<p class="live"><i aria-hidden="true"></i>Connected</p>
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
			{#if whatsapp.needsRelink}
				<div class="relink" role="alert">
					<span class="relink-icon" aria-hidden="true">!</span>
					<div>
						<strong>WhatsApp disconnected</strong>
						<p>Your phone removed this device. Link WhatsApp again to resume order updates.</p>
						<ol>
							<li>Open WhatsApp on the shop phone</li>
							<li>Choose Linked devices, then Link a device</li>
							<li>Tick both boxes, press Link WhatsApp, then scan the code</li>
						</ol>
					</div>
				</div>
			{/if}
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

	{#if isMock && data.mainShopId}
		<section class="card enter" style="--i: 6">
			<h3>WhatsApp messages (mock preview)</h3>
			<p class="muted">Simulated WhatsApp handoffs for this shop. Shows queued, sent and delivered messages only.</p>
			{#if messagesError}
				<p class="banner" role="alert">{messagesError}</p>
			{:else if !messagesLoaded}
				<p class="muted">Loading messages…</p>
			{:else if messages.length}
				<div class="row">
					<button class="btn" onclick={enqueueTestMessage} disabled={pending === 'whatsapp'}>Enqueue test message</button>
				</div>
				<ul data-testid="mock-messages">
					{#each messages as m (m.eventId)}
						<li class:queued={m.status === 'queued'} class:sent={m.status === 'sent'} class:delivered={m.status === 'delivered'} class:failed={m.status === 'failed'}>
							<span class="kind">{m.kind}</span>
							<span class="order">{m.orderId}</span>
							<span class="badge">{m.status}</span>
							<span class="to">to {m.recipientHint || '—'}</span>
							{#if m.status === 'queued'}
								<div class="actions">
									<button class="btn small" onclick={() => advanceMessage(m.eventId, 'sent')}>Mark sent</button>
									<button class="btn small" onclick={() => advanceMessage(m.eventId, 'failed')}>Mark failed</button>
								</div>
							{:else if m.status === 'sent'}
								<button class="btn small" onclick={() => advanceMessage(m.eventId, 'delivered')}>Mark delivered</button>
							{:else if m.dispatchedAt}
								<span class="sent-at">delivered {new Date(m.dispatchedAt).toLocaleTimeString()}</span>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted">No messages yet. Enqueue a test message or make a sale to see one appear.</p>
			{/if}
		</section>
	{/if}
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
	.mock {
		background: var(--alt);
		border: 1px solid var(--border);
		color: var(--text-dim);
		font-size: 0.875rem;
		padding: 8px 12px;
		border-radius: var(--r-control);
		margin-top: 8px;
	}
	ul[data-testid="mock-messages"] {
		display: grid;
		gap: 8px;
		margin-top: 12px;
		list-style: none;
		padding: 0;
	}
	ul[data-testid="mock-messages"] li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 8px 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-control);
		background: var(--panel);
		font-size: 0.875rem;
	}
	ul[data-testid="mock-messages"] .kind { font-weight: 600; }
	ul[data-testid="mock-messages"] .order { font-family: ui-monospace, SFMono-Regular, monospace; }
	ul[data-testid="mock-messages"] .badge {
		display: inline-block;
		font-size: 0.75rem;
		padding: 2px 8px;
		border-radius: 10px;
		background: var(--alt);
		color: var(--text-dim);
	}
	ul[data-testid="mock-messages"] .to { color: var(--text-dim); }
	ul[data-testid="mock-messages"] .actions { display: flex; gap: 6px; }
	ul[data-testid="mock-messages"] .sent-at { color: var(--text-dim); font-size: 0.75rem; }
	ul[data-testid="mock-messages"] li.queued .badge { background: var(--warning-tint); color: var(--warning); }
	ul[data-testid="mock-messages"] li.sent .badge { background: var(--primary-tint); color: var(--primary); }
	ul[data-testid="mock-messages"] li.delivered .badge { background: var(--success-tint); color: var(--success); }
	ul[data-testid="mock-messages"] li.failed .badge { background: var(--danger-tint); color: var(--danger); }
	.live {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
		animation: wa-in 0.35s ease-out both;
	}
	.live i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--success);
		color: var(--success);
		animation: pulse-ring 2s infinite;
	}
	.relink {
		display: flex;
		gap: 14px;
		margin-bottom: 14px;
		padding: 14px 16px;
		border: 1px solid var(--border-gold);
		border-radius: var(--r-control);
		background: var(--alt);
		animation: wa-in 0.4s ease-out both;
	}
	.relink p {
		margin: 4px 0 8px;
	}
	.relink ol {
		margin: 0;
		padding-left: 18px;
		color: var(--text-dim);
	}
	.relink-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		font-weight: 800;
		color: #111;
		background: #f5b942;
		animation: wa-pulse 2s infinite;
	}
	@keyframes wa-in {
		from { opacity: 0; transform: translateY(8px); }
	}
	@keyframes wa-pulse {
		0% { box-shadow: 0 0 0 0 rgb(245 185 66 / 0.5); }
		70% { box-shadow: 0 0 0 10px rgb(245 185 66 / 0); }
		100% { box-shadow: 0 0 0 0 rgb(245 185 66 / 0); }
	}
	@media (prefers-reduced-motion: reduce) {
		.live, .live i, .relink, .relink-icon { animation: none; }
	}
</style>
