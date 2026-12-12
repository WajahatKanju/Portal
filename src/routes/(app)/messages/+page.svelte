<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
import { onMount } from 'svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	const KEY = 'portal_message_ids';
const LABELS: Record<string, string> = {
queued: 'Waiting to send', sending: 'Sending', sent: 'Sent', delivered: 'Delivered',
failed: 'Failed', dead: 'Failed', expired: 'Expired, not sent', reconcile: 'Not confirmed'
};
	let senderId = $state('');
	let pending = $state(false);
	let recent = $state<string[]>([]);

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
</script>

<svelte:head><title>Messages · Portal</title></svelte:head>

<header class="enter">
	<h2>Messages</h2>
	<p class="muted">Send a WhatsApp message from a connected number.</p>
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}
{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}
{#if form?.queued}<p class="banner success" role="status">Queued: <code>{form.queued.id}</code></p>{/if}

{#if data.senders.length && data.shops.length}
	<section class="card enter" style="--i: 1">
		<form
			method="POST"
			action="?/queue"
			use:enhance={() => {
				pending = true;
				return async ({ result, update }) => {
					const queued = result.type === 'success' ? (result.data?.queued as { id?: string } | undefined) : undefined;
					if (queued?.id) remember(queued.id);
					await update();
if (result.type === 'failure' && result.status === 409) await invalidateAll();
					if (queued) senderId = '';
					pending = false;
				};
			}}
		>
			<input type="hidden" name="idempotency_key" value={data.sendKey} />
			<label>Sender
				<select class="input" name="sender_id" value={sender?.id} onchange={(e) => (senderId = e.currentTarget.value)}>
					{#each data.senders as s (s.id)}
						<option value={s.id}>{s.phone} · {s.status}</option>
					{/each}
				</select>
			</label>
			<label>Shop
				<select class="input" name="shop_id">
					{#each shops as shop (shop.id)}
						<option value={shop.id}>{shop.name}</option>
					{/each}
				</select>
			</label>
			<label>Recipient <input class="input" name="to" type="tel" placeholder="+923XXXXXXXXX" required /></label>
			<label>Message <textarea class="input" name="body_text" rows="4" required></textarea></label>
			<button class="btn primary" disabled={pending}>{pending ? 'Sending…' : 'Queue message'}</button>
		</form>
	</section>
{:else if !data.failure}
	<section class="card enter" style="--i: 1">
		<h3>Nothing to send from yet</h3>
		<p class="muted">You need a shop and a connected WhatsApp number.</p>
	</section>
{/if}

{#if recent.length}
	<section class="card enter" style="--i: 2">
		<h3>Recent messages</h3>
		{#each recent as id (id)}
			<form method="POST" action="?/status" class="row spread" use:enhance>
				<input type="hidden" name="id" value={id} />
				<code>{id}</code>
				{#if form?.checked?.id === id}<span class="badge">{LABELS[form.checked.status] ?? form.checked.status}</span>{/if}
				<button class="btn small">Check status</button>
			</form>
		{/each}
	</section>
{/if}

<style>
	form { display: grid; gap: 12px; }
	label { display: grid; gap: 4px; }
	code { word-break: break-all; }
</style>
