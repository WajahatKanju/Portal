<script lang="ts">
	import { enhance } from '$app/forms';
	import CopyButton from '../../../../../lib/ui/CopyButton.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let pending = $state(false);

	const expires = $derived(
		form?.claim
			? new Date(form.claim.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
			: null
	);

	const copy = async (code: string) => {
		await navigator.clipboard.writeText(code);
	};
</script>

<svelte:head><title>Link POS · {data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<header class="row spread">
	<div>
		<a class="hint" href="/shops/{data.shop?.id}">← {data.shop?.name ?? 'Shop'}</a>
		<h2>Link to Storefront</h2>
	</div>
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}

{#if data.shop}
	<section class="card enter" style="--i: 1">
		<h3>Connect your POS</h3>
		<p class="muted">Copy this code and paste it on the POS. It works once and expires soon.</p>

		{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}

		{#if form?.claim}
			<code class="code">{form.claim.code}</code>
			<span class="hint">Expires at {expires}</span>
			<div class="row"><CopyButton value={form.claim.code} label="Copy claim code" /></div>
		{/if}

		<form
			method="POST"
			action="?/link"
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

	<section class="card enter" style="--i: 2">
		<h3>POS instructions</h3>
		<ol class="muted">
			<li>Open your POS desktop app → Settings → Link to Storefront.</li>
			<li>Paste the code above into the POS.</li>
			<li>Tap <em>Link</em> — your sales will flow to this dashboard.</li>
		</ol>
	</section>
{/if}

<style>
	@keyframes cs-rise {
		from { opacity: 0; transform: translateY(8px); }
		to { opacity: 1; transform: none; }
	}
	@keyframes cs-shake {
		0%, 100% { transform: translateX(0); }
		20% { transform: translateX(-6px); }
		40% { transform: translateX(6px); }
		60% { transform: translateX(-4px); }
		80% { transform: translateX(3px); }
	}
	@keyframes cs-bar {
		from { background-position: -50% 0; }
		to { background-position: 150% 0; }
	}
</style>
