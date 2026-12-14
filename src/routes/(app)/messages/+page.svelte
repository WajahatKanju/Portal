<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { appPath } from '../../../lib/paths';
	import type { ActionData, PageData } from './$types';

	interface CheckedInfo {
		id: string;
		status: string;
		recipient?: string;
		attempts?: number;
		lastError?: string | null;
	}

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const KEY = 'portal_message_ids';
	const LABELS: Record<string, string> = {
		queued: 'Waiting to send',
		sending: 'Sending',
		sent: 'Sent',
		delivered: 'Delivered',
		failed: 'Failed',
		dead: 'Failed',
		expired: 'Expired, not sent',
		reconcile: 'Not confirmed'
	};
	const EXPLANATIONS: Record<string, string> = {
		queued: 'Queued for delivery by the messaging worker.',
		sending: 'Handing off to WhatsApp now.',
		sent: 'Accepted by WhatsApp for delivery.',
		delivered: 'Delivered to the recipient.',
		failed: 'Delivery failed and could not be completed.',
		dead: 'Stopped retrying after repeated failures.',
		expired: 'The send window expired before WhatsApp accepted it.',
		reconcile: 'Delivery could not be confirmed with WhatsApp.'
	};

	let senderId = $state('');
	let bodyText = $state('');
	let pending = $state(false);
	let checkingId = $state<string | null>(null);
	let recent = $state<string[]>([]);
	let checkedCache = $state<Record<string, CheckedInfo>>({});

	const sender = $derived(data.senders.find((s) => s.id === senderId) ?? data.senders[0]);
	// A shop's own number serves that shop only; a business number serves any shop.
	const shops = $derived.by(() => {
		const own = data.shops.filter((s) => s.id === sender?.scopeId);
		return own.length ? own : data.shops;
	});

	onMount(() => {
		try {
			recent = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		} catch {
			recent = [];
		}
	});

	function remember(id: string) {
		recent = [id, ...recent.filter((v) => v !== id)].slice(0, 20);
		try {
			localStorage.setItem(KEY, JSON.stringify(recent));
		} catch {
			// Storage is optional.
		}
	}

	function toneOf(status: string): 'ok' | 'warn' | 'bad' {
		if (status === 'sent' || status === 'delivered') return 'ok';
		if (status === 'failed' || status === 'dead' || status === 'expired') return 'bad';
		return 'warn';
	}

	function senderTone(status: string): 'ok' | 'warn' {
		return status === 'connected' || status === 'active' || status === 'ready' ? 'ok' : 'warn';
	}

	function statusInfo(id: string): CheckedInfo | null {
		const fromForm = form?.checked as CheckedInfo | undefined;
		if (fromForm?.id === id) return fromForm;
		return checkedCache[id] ?? null;
	}

	function needsPairingHint(reason: string | null | undefined): boolean {
		return typeof reason === 'string' && /not paired|unpaired/i.test(reason);
	}
</script>

<svelte:head><title>Messages · Portal</title></svelte:head>

<header class="row spread enter">
	<div>
		<h2>Messages</h2>
		<p class="muted">Send a WhatsApp message from a connected number and track delivery.</p>
	</div>
	<a class="btn" href={appPath('/account')}>WhatsApp settings</a>
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}
{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}
{#if form?.queued}
	<p class="banner success" role="status">
		Message queued ({LABELS[form.queued.status] ?? form.queued.status}). ID: <code>{form.queued.id}</code>
	</p>
{/if}

<div class="messages-layout">
	{#if data.senders.length && data.shops.length}
		<section class="card enter composer" style="--i: 1">
			<div class="row spread">
				<h3>New message</h3>
				{#if sender}
					<span class="badge {senderTone(sender.status)}">
						<i class="dot"></i>{sender.phone} · {sender.status}
					</span>
				{/if}
			</div>

			<form
				method="POST"
				action="?/queue"
				use:enhance={() => {
					pending = true;
					return async ({ result, update }) => {
						const queued = result.type === 'success' ? (result.data?.queued as { id?: string } | undefined) : undefined;
						if (queued?.id) {
							remember(queued.id);
							bodyText = '';
						}
						await update();
						if (result.type === 'failure' && result.status === 409) await invalidateAll();
						if (queued) senderId = '';
						pending = false;
					};
				}}
			>
				<input type="hidden" name="idempotency_key" value={data.sendKey} />
				<div class="fields-row">
					<label>
						<span class="label-text">Sender</span>
						<select class="input" name="sender_id" value={sender?.id} onchange={(e) => (senderId = e.currentTarget.value)}>
							{#each data.senders as s (s.id)}
								<option value={s.id}>{s.phone} · {s.status}</option>
							{/each}
						</select>
					</label>
					<label>
						<span class="label-text">Shop</span>
						<select class="input" name="shop_id">
							{#each shops as shop (shop.id)}
								<option value={shop.id}>{shop.name}</option>
							{/each}
						</select>
					</label>
				</div>
				<label>
					<span class="label-text">Recipient</span>
					<input class="input" name="to" type="tel" placeholder="+923XXXXXXXXX" required />
					<span class="hint">Include the country code, e.g. +923001234567.</span>
				</label>
				<label>
					<span class="label-text">Message</span>
					<textarea class="input" name="body_text" rows="4" bind:value={bodyText} placeholder="Write the WhatsApp message to send…" required></textarea>
					<span class="hint">{bodyText.length} characters</span>
				</label>
				<div class="row spread">
					<span class="hint">Sent from your connected WhatsApp number.</span>
					<button class="btn primary" disabled={pending}>{pending ? 'Sending…' : 'Send message'}</button>
				</div>
			</form>
		</section>
	{:else if !data.failure}
		<section class="card empty enter" style="--i: 1">
			<span class="empty-mark" aria-hidden="true">✦</span>
			<h3>Nothing to send from yet</h3>
			<p class="muted">You need a shop and a connected WhatsApp number before sending messages.</p>
			<div class="row">
				<a class="btn primary" href={appPath('/account')}>Connect WhatsApp</a>
				<a class="btn" href={appPath('/create-storefront')}>New storefront</a>
			</div>
		</section>
	{/if}

	<section class="card enter history" style="--i: 2">
		<div class="row spread">
			<div>
				<h3>Recent messages</h3>
				<p class="hint">Check delivery status and failure details for messages sent from this browser.</p>
			</div>
		</div>

		{#if recent.length}
			<ul class="message-list">
				{#each recent as id (id)}
					{@const info = statusInfo(id)}
					{@const tone = info ? toneOf(info.status) : null}
					<li class="message-item">
						<div class="row spread">
							<div class="message-meta">
								{#if info}
									<span class="badge {tone}">
										<i class="dot"></i>{LABELS[info.status] ?? info.status}
									</span>
								{:else}
									<span class="badge">Not checked</span>
								{/if}
								{#if info?.recipient}
									<strong>{info.recipient}</strong>
								{/if}
							</div>
							<form
								method="POST"
								action="?/status"
								use:enhance={() => {
									checkingId = id;
									return async ({ result, update }) => {
										if (result.type === 'success') {
											const checked = result.data?.checked as CheckedInfo | undefined;
											if (checked?.id) {
												checkedCache = { ...checkedCache, [checked.id]: checked };
											}
										}
										await update();
										checkingId = null;
									};
								}}
							>
								<input type="hidden" name="id" value={id} />
								<button class="btn small" disabled={checkingId === id}>
									{checkingId === id ? 'Checking…' : 'Check status'}
								</button>
							</form>
						</div>

						{#if info}
							<p class="hint">
								{EXPLANATIONS[info.status] ?? `Status: ${info.status}.`}
								{#if typeof info.attempts === 'number' && info.attempts > 0}
									({info.attempts} {info.attempts === 1 ? 'attempt' : 'attempts'})
								{/if}
							</p>
							{#if info.lastError}
								<p class="error-detail" role="status">
									<strong>Reason:</strong> {info.lastError}
									{#if needsPairingHint(info.lastError)}
										— <a href={appPath('/account')}>Pair your WhatsApp number in Account</a>.
									{/if}
								</p>
							{/if}
						{/if}

						<code class="hint msg-id">{id}</code>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">No messages sent from this browser yet.</p>
		{/if}
	</section>
</div>

<style>
	.messages-layout {
		display: grid;
		gap: 20px;
		align-items: start;
	}
	@media (min-width: 900px) {
		.messages-layout {
			grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		}
	}
	.composer,
	.history {
		display: grid;
		gap: 16px;
	}
	.composer form {
		display: grid;
		gap: 14px;
	}
	.fields-row {
		display: grid;
		gap: 12px;
	}
	@media (min-width: 600px) {
		.fields-row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	label {
		display: grid;
		gap: 6px;
	}
	.label-text {
		font-weight: 600;
		font-size: 0.9rem;
	}
	.empty {
		display: grid;
		gap: 12px;
		justify-items: start;
	}
	.empty-mark {
		font-size: 1.5rem;
		color: var(--primary);
	}
	.message-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}
	.message-item {
		display: grid;
		gap: 8px;
		padding: 12px 14px;
		border-radius: var(--r-control);
		border: 1px solid var(--border-subtle);
		background: var(--surface);
	}
	.message-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.error-detail {
		margin: 0;
		padding: 8px 10px;
		border-radius: var(--r-control);
		background: var(--danger-tint);
		color: var(--danger);
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	.error-detail a {
		color: inherit;
		font-weight: 700;
		text-decoration: underline;
	}
	.msg-id {
		font-size: 0.75rem;
		word-break: break-all;
	}
</style>
