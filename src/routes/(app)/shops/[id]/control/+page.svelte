<script lang="ts">
	import { enhance } from '$app/forms';
	import { CONTROL_KINDS, describeAnswer, describeOutcome, freshness } from '../../../../../lib/shop/control';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let pending = $state(false);
	let kind = $state<string>(CONTROL_KINDS[0].kind);
	let scope = $state<'shop' | 'till' | 'business'>('shop');
	const tillName = (id: string) => data.tills.find((t) => t.installation_id === id)?.installation_id ?? id;
	const targets = $derived(data.tills.filter((t) => t.platform_installation_id));
	const chosen = $derived(CONTROL_KINDS.find((k) => k.kind === kind) ?? CONTROL_KINDS[0]);
	const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
</script>

<svelte:head><title>Control · {data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<header class="row spread">
	<div>
		<a class="hint" href="/shops/{data.shop?.id}">← {data.shop?.name ?? 'Shop'}</a>
		<h2>Control your tills</h2>
	</div>
</header>

{#if data.failure}<p class="banner" role="alert">{data.failure}</p>{/if}

{#if data.shop}
	<section class="card enter" style="--i: 1">
		<h3>Tills</h3>
		{#if data.tills.length === 0}
			<p class="muted">No till has reported in yet. Link a POS computer first.</p>
		{:else}
			<ul class="tills">
				{#each data.tills as till (till.installation_id)}
					<li>
						<code>{till.installation_id}</code>
						<span class="pill {freshness(till)}">{freshness(till)}</span>
						<span class="hint">last heard {when(till.reported_at)}</span>
						{#if till.pending_outcomes > 0}<span class="hint">{till.pending_outcomes} answers on their way</span>{/if}
						{#if till.last_error}<span class="hint" role="status">Trouble: {till.last_error}</span>{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card enter" style="--i: 2">
		<h3>Tell the tills to change something</h3>
		<p class="muted">
			A till that is offline will do it as soon as it is back. Tills in this shop all follow the same orders, in order.
		</p>
		{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}
		{#if form?.issued}
			<p class="banner ok" role="status">
				{form.issued.count === 1 ? `Sent as order #${form.issued.seq}.` : `Sent to ${form.issued.count} shops.`}
				{#if form.issued.problems > 0}{form.issued.problems} shop(s) could not be reached. Try those again.{/if}
			</p>
		{/if}

		<form
			method="POST"
			action="?/issue"
			use:enhance={() => {
				pending = true;
				return async ({ update }) => {
					await update({ reset: false });
					pending = false;
				};
			}}
		>
			<input type="hidden" name="key" value={data.formKey} />
			<label>
				What to do
				<select name="kind" bind:value={kind}>
					{#each CONTROL_KINDS as k (k.kind)}<option value={k.kind}>{k.label}</option>{/each}
				</select>
			</label>
			{#each chosen.fields as f (kind + f.name)}
				<label>
					{f.label}
					<input
						name="f_{f.name}"
						type={f.type === 'number' ? 'number' : 'text'}
						inputmode={f.type === 'number' || f.type === 'pin' ? 'numeric' : undefined}
						autocomplete="off"
						required={!f.optional}
					/>
					{#if f.hint}<span class="hint">{f.hint}</span>{/if}
				</label>
			{/each}
			{#if chosen.fields.length === 0}
				<label>
					Details
					<textarea name="payload" rows="4" spellcheck="false" placeholder={chosen.rawExample}></textarea>
				</label>
				<p class="hint">Example: <code>{chosen.rawExample}</code></p>
			{/if}
			<fieldset>
				<legend>Who should do it</legend>
				<label class="row"><input type="radio" name="scope" value="shop" bind:group={scope} /> Every till in this shop</label>
				<label class="row">
					<input type="radio" name="scope" value="till" bind:group={scope} disabled={targets.length === 0} /> One till
				</label>
				{#if scope === 'till'}
					<select name="target" aria-label="Which till">
						{#each targets as t (t.installation_id)}
							<option value={t.platform_installation_id}>{t.installation_id}</option>
						{/each}
					</select>
				{/if}
				<label class="row">
					<input type="radio" name="scope" value="business" bind:group={scope} /> Every shop in my business
				</label>
			</fieldset>
			{#if chosen.lockable}
				<label class="row">
					<input type="checkbox" name="important" />
					Important: staff at the till cannot change this locally
				</label>
			{/if}
			<label>
				Give up after (hours, 0 = never)
				<input type="number" name="expiresInHours" min="0" max="720" value="0" />
			</label>
			<button class="btn primary" disabled={pending}>{pending ? 'Sending…' : 'Send to tills'}</button>
		</form>
	</section>

	<section class="card enter" style="--i: 3">
		<h3>Recent orders</h3>
		{#if data.commands.length === 0}
			<p class="muted">You have not sent anything yet.</p>
		{:else}
			<table>
				<thead><tr><th>#</th><th>What</th><th>Sent</th><th>Result</th></tr></thead>
				<tbody>
					{#each data.commands as c (c.id)}
						<tr>
							<td>{c.seq}</td>
							<td>{c.kind}{#if c.important} <span class="pill">important</span>{/if}</td>
							<td>{when(c.issued_at)}</td>
							<td class:bad={c.outcomes?.some((o) => o.state === 'rejected')}>
								{describeOutcome(c)}
								{#if (c.outcomes?.length ?? 0) > 1 || c.target}
									<ul class="answers">
										{#each c.outcomes ?? [] as o (o.installation_id + ':' + (o.delegate ?? ''))}
											<li class:bad={o.state === 'rejected'}>{describeAnswer(o, tillName)}</li>
										{/each}
									</ul>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<section class="card enter" style="--i: 4">
		<h3>What happened at the tills</h3>
		{#if data.journal.length === 0}
			<p class="muted">Nothing has been reported yet.</p>
		{:else}
			<table>
				<thead><tr><th>When</th><th>Who</th><th>Did</th><th>Result</th></tr></thead>
				<tbody>
					{#each data.journal as e (e.installation_id + ':' + e.id)}
						<tr>
							<td>{when(e.at)}</td>
							<td>{e.cashier_id || e.device_id}</td>
							<td>{e.op}</td>
							<td class:bad={!e.ok}>{e.ok ? 'ok' : (e.code ?? 'failed')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
{/if}

<style>
	.tills { list-style: none; padding: 0; display: grid; gap: 0.5rem; }
	.pill { border-radius: 999px; padding: 0 0.5rem; font-size: 0.75rem; border: 1px solid currentColor; }
	.pill.live { color: #2a7a3b; }
	.pill.recent { color: #9a6b00; }
	.pill.stale { color: #a33; }
	.bad { color: #a33; }
	.answers { list-style: none; padding: 0; margin: 0.25rem 0 0; font-size: 0.8rem; }
	fieldset { border: 1px solid var(--line, #ddd); margin: 0.75rem 0; }
	textarea { width: 100%; font-family: monospace; }
	table { width: 100%; border-collapse: collapse; }
	th, td { text-align: left; padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--line, #ddd); }
</style>
