<script lang="ts">
	import { enhance } from '$app/forms';
	import { appPath } from '../../../../lib/paths';
	import CopyButton from '../../../../lib/ui/CopyButton.svelte';
	import MonitorPanel from '../../../../lib/ui/MonitorPanel.svelte'; // step4
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let pending = $state('');
	type Host = { id: string; status: string; key?: string };
	const installations: Host[] = $derived((form?.installations ?? data.installations ?? []) as Host[]);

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
	{#if import.meta.env.DEV && data.shop}
		<a class="hint" href="/dev/backend?shop={encodeURIComponent(data.shop.id)}">Backend console →</a>
	{/if}
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}
{#if form?.message}<p class="banner" role="status">{form.message}</p>{/if}

{#if data.shop && !data.installationsAvailable}
	<section class="card enter" style="--i: 1">
		<h3>Secure your account first</h3>
		<p class="muted">
			Claim codes, linked POS computers and the live monitor need an account protected by an
			authenticator app.
		</p>
		<a class="btn primary" href="/account">Finish account setup</a>
	</section>
{/if}

{#if data.shop}
	<section class="card enter" style="--i: 1">
		<h3>Connect your POS</h3>
		<p class="muted">Get a code, then enter it on the POS. It works once and expires after a few minutes.</p>

		{#if form?.claim}
			<code class="code">{form.claim.code}</code>
			<span class="hint">Expires at {expires}</span>
			<div class="row"><CopyButton value={form.claim.code} label="Copy claim code" /></div>
		{/if}

		<form
			method="POST"
			action="?/claim"
			use:enhance={() => {
				pending = 'claim';
				return async ({ update }) => {
					await update();
					pending = '';
				};
			}}
		>
			<button class="btn primary" disabled={pending === 'claim' || !data.installationsAvailable}>
				{pending === 'claim' ? 'Getting code…' : form?.claim ? 'Get a new code' : 'Get claim code'}
			</button>
		</form>
	</section>

	{#if data.installationsAvailable}
		<section class="card enter" style="--i: 2">
			<h3>Linked POS computers</h3>
			{#if data.installationsFailure}
				<p class="banner" role="alert">{data.installationsFailure}</p>
			{:else if installations.length === 0}
				<p class="muted">No POS computer is linked to this shop yet.</p>
			{:else}
				<ul class="hosts">
					{#each installations as host (host.id)}
						<li>
							<code>{host.id}</code>
							{#if host.status === 'active'}
								<form
									method="POST"
									action="?/revoke"
									use:enhance={() => {
										pending = host.id;
										return async ({ update }) => {
											await update();
											pending = '';
										};
									}}
									onsubmit={(event) => {
										if (!confirm('Revoke remote access for this POS computer?')) event.preventDefault();
									}}
								>
									<input type="hidden" name="installationId" value={host.id} />
									<input type="hidden" name="idempotencyKey" value={host.key} />
									<button class="btn small" disabled={pending === host.id}>
										{pending === host.id ? 'Revoking…' : 'Revoke'}
									</button>
								</form>
							{:else}
								<span class="badge warn"><i class="dot"></i>{host.status.replace(/_/g, ' ')}</span>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}

	<nav class="card enter" style="--i: 3" aria-label="Shop data">
		<h3>Shop data</h3>
		<div class="row">
			<a class="btn small" href="/shops/{data.shop.id}/inventory">Inventory</a>
			<a class="btn small" href="/shops/{data.shop.id}/orders">Orders</a>
			<a class="btn small" href="/shops/{data.shop.id}/control">Control</a>
		</div>
	</nav>

	<MonitorPanel monitor={data.monitor} />
{/if}

<style>
	.hosts {
		list-style: none;
		margin: 12px 0 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.hosts li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 12px;
		border-radius: var(--r-control);
		background: var(--alt);
		border: 1px solid var(--border-subtle);
	}
	.hosts code {
		font-size: 0.85rem;
		word-break: break-all;
	}
</style>
