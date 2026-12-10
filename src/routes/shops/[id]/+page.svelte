<script lang="ts">
	import { enhance } from '$app/forms';
	import CopyButton from '../../../lib/ui/CopyButton.svelte';
	import MonitorPanel from '../../../lib/ui/MonitorPanel.svelte'; // step4
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let pending = $state(false);

	const expires = $derived(
		form?.claim
			? new Date(form.claim.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
			: null
	);
</script>

<svelte:head><title>{data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<header class="enter">
	<a class="hint" href="/shops">← My shops</a>
	<h2>{data.shop?.name ?? 'Shop'}</h2>
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}

{#if data.shop}
	<section class="card enter" style="--i: 1">
		<h3>Connect your POS</h3>
		<p class="muted">Get a code, then enter it on the POS. It works once and expires after a few minutes.</p>

		{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}

		{#if form?.claim}
			<code class="code">{form.claim.code}</code>
			<span class="hint">Expires at {expires}</span>
			<div class="row"><CopyButton value={form.claim.code} label="Copy claim code" /></div>
		{/if}

		<form
			method="POST"
			action="?/claim"
			use:enhance={() => {
				pending = true;
				return async ({ update }) => {
					await update();
					pending = false;
				};
			}}
		>
			<button class="btn primary" disabled={pending}>
				{pending ? 'Getting code…' : form?.claim ? 'Get a new code' : 'Get claim code'}
			</button>
		</form>
	</section>

	<MonitorPanel monitor={data.monitor} />
{/if}
