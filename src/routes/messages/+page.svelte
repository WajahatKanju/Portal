<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let pending = $state('idle');
	let sendError = $state<string | null>(null);
	let sendOk = $state<{ id: string; status: string } | null>(null);

	// Map sender_id -> shop_id (scope_id) for business WhatsApp senders.
	const senderShopIds = $derived(new Map(data.senders.map((s) => [s.id, s.scopeId ?? ''])));

	// Recent message IDs stored in browser so the owner can re-check status.
	const STORAGE_KEY = 'portal_message_ids';
	const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
	let recentIds: string[] = $state(stored ? JSON.parse(stored) : []);

	const addRecentId = (id: string) => {
		const next = [id, ...recentIds].filter((v, i, a) => a.indexOf(v) === i).slice(0, 20);
		recentIds = next;
		if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
	};

	onMount(() => {
		const shopIdInput = document.getElementById('shop-id-input') as HTMLInputElement | null;
		if (shopIdInput && data.senders.length > 0) {
			shopIdInput.value = data.senders[0].scopeId ?? '';
		}
	});

	const handleSenderChange = (event: Event) => {
		const select = event.target as HTMLSelectElement;
		const shopIdInput = document.getElementById('shop-id-input') as HTMLInputElement | null;
		if (shopIdInput && select.value) {
			shopIdInput.value = senderShopIds.get(select.value) ?? '';
		}
	};

	const handleSend = async (event: SubmitEvent) => {
		event.preventDefault();
		pending = 'sending';
		sendError = null;
		sendOk = null;

		const formData = new FormData(event.currentTarget as HTMLFormElement);
		const senderId = (formData.get('sender_id') ?? '').toString().trim();
		const to = (formData.get('to') ?? '').toString().trim();
		const bodyText = (formData.get('body_text') ?? '').toString().trim();
		const purpose = (formData.get('purpose') ?? 'owner_message').toString().trim();
		const category = (formData.get('category') ?? 'transactional').toString().trim();
		const shopId = (formData.get('shop_id') ?? '').toString().trim();
		const idempotencyKey = (formData.get('idempotency_key') ?? '').toString().trim() || crypto.randomUUID();

		if (!senderId || !to || !bodyText || !shopId) {
			sendError = 'sender_id, to, body_text and shop_id are required.';
			pending = 'idle';
			return;
		}

		try {
			const res = await fetch('/api/messages', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sender_id: senderId, to, body_text: bodyText, purpose, category, shop_id: shopId, idempotency_key: idempotencyKey })
			});
			const json = await res.json().catch(() => ({}));
			if (!res.ok) {
				sendError = typeof json.error?.message === 'string' ? json.error.message : `Server answered ${res.status}.`;
				pending = 'idle';
				return;
			}
			sendOk = { id: typeof json.id === 'string' ? json.id : '', status: typeof json.status === 'string' ? json.status : 'queued' };
			if (sendOk.id) addRecentId(sendOk.id);
		} catch {
			sendError = 'Could not reach the server. Try again in a moment.';
		} finally {
			pending = 'idle';
		}
	};

	const checkStatus = async (id: string) => {
		try {
			const res = await fetch(`/api/messages/${encodeURIComponent(id)}`);
			const json = await res.json().catch(() => ({}));
			if (!res.ok) return `Error ${res.status}`;
			return typeof json.status === 'string' ? json.status : 'unknown';
		} catch {
			return 'unavailable';
		}
	};
</script>

<svelte:head><title>Messages · Portal</title></svelte:head>

<header class="row spread enter">
	<div>
		<h2>Messages</h2>
		<p class="muted">Queue a message through any connected sender. Recent message IDs stay in this browser.</p>
	</div>
</header>

{#if data.senders.length === 0}
	<section class="card empty enter" style="--i: 1">
		<span class="empty-mark" aria-hidden="true">✦</span>
		<h3>No message senders</h3>
		<p class="muted">Connect a WhatsApp or manual sender in Platform first, then come back here to queue messages.</p>
		<div class="row"><a class="btn" href="/shops">My shops</a></div>
	</section>
{:else}
	<section class="card enter" style="--i: 1">
		<h3>Queue a new message</h3>
		<form method="POST" action="?/queue" use:enhance onsubmit={handleSend}>
			<div class="row">
				<label class="sr-only" for="msg-sender">Sender</label>
				<select id="msg-sender" class="input" name="sender_id" required onchange={handleSenderChange}>
					{#each data.senders as s}
						<option value={s.id} data-shop-id={s.scopeId ?? ''}>{s.phone} · {s.provider} · {s.status}</option>
					{/each}
				</select>
				<input id="shop-id-input" type="hidden" name="shop_id" />
			</div>
			<div class="row">
				<label class="sr-only" for="msg-recipient">Recipient</label>
				<input id="msg-recipient" class="input" name="to" type="tel" placeholder="+923XXXXXXXXX" required />
			</div>
			<div class="row">
				<label class="sr-only" for="msg-message">Message</label>
				<textarea id="msg-message" class="input" name="body_text" rows="4" placeholder="Your message text…" required></textarea>
			</div>
			<div class="row">
				<label class="sr-only" for="msg-purpose">Purpose</label>
				<input id="msg-purpose" class="input" name="purpose" value="owner_message" placeholder="e.g. owner_message" />
			</div>
			<div class="row">
				<label class="sr-only" for="msg-category">Category</label>
				<input id="msg-category" class="input" name="category" value="transactional" placeholder="e.g. transactional" />
			</div>
			<div class="row">
				<label class="sr-only" for="msg-idempotency-key-optional">Idempotency key (optional)</label>
				<input id="msg-idempotency-key-optional" class="input" name="idempotency_key" placeholder="auto-generated if blank" />
			</div>
			<div class="row">
				<button class="btn primary" disabled={pending === 'sending'}>
					{pending === 'sending' ? 'Sending…' : 'Queue message'}
				</button>
			</div>
			{#if sendError}<p class="banner" role="alert">{sendError}</p>{/if}
			{#if sendOk}<p class="banner" role="status">Queued: <code>{sendOk.id}</code> · status: {sendOk.status}</p>{/if}
		</form>
	</section>

	<section class="card enter" style="--i: 2">
		<h3>Recent message IDs</h3>
		{#if recentIds.length === 0}
			<p class="muted">No messages queued from this browser yet.</p>
		{:else}
			<ul class="hosts">
				{#each recentIds as id}
					<li>
						<code>{id}</code>
						<button class="btn small" onclick={() => {
							checkStatus(id).then((s) => {
								alert(`Message ${id}: ${s}`);
							});
						}}>Check status</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.sr-only {
		position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0;
		overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
	}
	.hosts {
		list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 10px;
	}
	.hosts li {
		display: flex; align-items: center; justify-content: space-between; gap: 12px;
		padding: 10px 12px; border-radius: var(--r-control); background: var(--alt); border: 1px solid var(--border-subtle);
	}
	.hosts code { font-size: 0.85rem; word-break: break-all; }
	.empty-mark { color: var(--primary); font-size: 2.4rem; animation: float 3s ease-in-out infinite; }
	@keyframes float { 50% { transform: translateY(-8px) rotate(12deg); } }
</style>
