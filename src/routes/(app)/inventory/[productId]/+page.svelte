<script lang="ts">
	import DateField from '../../../../lib/ui/DateField.svelte';
	import { enhance } from '$app/forms';
	import DetailFields from '../../../../lib/inventory/DetailFields.svelte';
	import { ago, available, freshness, freshnessLabel, level, levelText, money, prettyDay, stockOf, today, type Product, type Shop } from '../../../../lib/inventory/model';
	import ProductPicture from '../../../../lib/inventory/ProductPicture.svelte';
	import SampleNote from '../../../../lib/inventory/SampleNote.svelte';
	import { appPath } from '../../../../lib/paths';
	import PageHeader from '../../../../lib/ui/PageHeader.svelte';
	import StatCard from '../../../../lib/ui/StatCard.svelte';
	import Tabs from '../../../../lib/ui/Tabs.svelte';
	import '../../../../lib/inventory/inventory.css';

	let {
		data,
		form = null
	}: {
		data: { product: Product; shops: Shop[]; sample: boolean; view: string; canEdit: boolean; money: boolean };
		form?: { message?: string; saved?: string } | null;
	} = $props();

	const p = $derived(data.product);
	const state = $derived(level(p));
	const options = $derived(p.variants ?? []);
	const here = $derived(appPath(`/inventory/${p.id}`));
	const tabs = $derived(
		[
			{ id: 'overview', label: 'Overview' },
			...(data.canEdit ? [{ id: 'stock', label: 'Update stock' }] : []),
			{ id: 'batches', label: `Batches & expiry (${p.batches?.length ?? 0})` },
			{ id: 'history', label: 'History' },
			...(data.canEdit ? [{ id: 'edit', label: 'Edit product' }] : [])
		].map((t) => ({ ...t, href: `${here}?view=${t.id}` }))
	);
	const view = $derived(tabs.some((t) => t.id === data.view) ? data.view : 'overview');
	const shopName = (id: string) => data.shops.find((s) => s.id === id)?.name ?? 'Your shop';
	const optionName = (id?: string) => options.find((v) => v.id === id)?.name;
	const batches = $derived([...(p.batches ?? [])].sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999')));
	const words = { sold: 'Sold', delivery: 'New delivery', returned: 'Returned', counted: 'Counted again', removed: 'Taken off the shelf' };
	const sign = { sold: '−', delivery: '+', returned: '+', counted: '= ', removed: '−' };

	/** How many of one option (or the whole product) a shop has, or null if it isn't sold there. */
	function cell(shopId: string, variantId?: string): number | null {
		const lines = variantId ? options.find((v) => v.id === variantId)!.stock : stockOf(p);
		if (!lines.some((l) => l.shopId === shopId)) return null;
		return available({ ...p, variants: undefined, stock: lines }, shopId);
	}
	const setAside = (shopId: string) => stockOf(p).filter((l) => l.shopId === shopId).reduce((n, l) => n + l.setAside, 0);
	// Forms keep what was typed when something is refused, and clear after saving.
	const submit = () => ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });
</script>

<svelte:head><title>{p.name} · Portal</title></svelte:head>

<PageHeader title={p.name} subtitle={[p.category, p.code ? `Barcode ${p.code}` : ''].filter(Boolean).join(' · ')} back={{ href: appPath('/inventory'), label: 'My products' }}>
	{#snippet meta()}
		<span class="badge" class:ok={state === 'ok'} class:warn={state === 'low'} class:bad={state === 'out'}><i class="dot"></i>{levelText(p)}</span>
	{/snippet}
</PageHeader>

{#if data.sample}<SampleNote />{/if}

<Tabs items={tabs} current={`${here}?view=${view}`} label="About this product" />

{#if form?.message}<p class="banner" role="alert">{form.message}</p>{/if}
{#if form?.saved}<p class="banner success" role="status">{form.saved}</p>{/if}

{#if view === 'overview'}
	<div class="top">
		<span class="hero"><ProductPicture product={p} /></span>
		<div class="inv-stats">
			<StatCard label="Ready to sell" value={available(p)} hint={p.unit ? `Counted by ${p.unit}` : undefined} />
			{#if p.priceMinor !== undefined}<StatCard label="Selling price" value={money(p.priceMinor)} />{/if}
			{#if p.costMinor !== undefined}<StatCard label="You pay" value={money(p.costMinor)} />{/if}
			{#if p.priceMinor !== undefined && p.costMinor !== undefined}<StatCard label="You earn on each" value={money(p.priceMinor - p.costMinor)} />{/if}
		</div>
	</div>

	<section class="card">
		<h2>Where you can find it</h2>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">Shop</th>
						{#each options as v (v.id)}<th scope="col">{v.name}<span class="hint">{money(v.priceMinor ?? p.priceMinor ?? 0)}</span></th>{/each}
						<th scope="col">{options.length ? 'Total' : 'Ready to sell'}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.shops as shop (shop.id)}
						<tr>
							<th scope="row">{shop.name}{#if setAside(shop.id)}<span class="hint">{setAside(shop.id)} set aside for orders</span>{/if}</th>
							{#each options as v (v.id)}<td>{cell(shop.id, v.id) ?? '—'}</td>{/each}
							<td><b>{cell(shop.id) ?? 'Not sold here'}</b></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{:else if view === 'stock'}
	<div class="split">
		<form method="POST" action="?/delivery&view=stock" class="card inv-form" use:enhance={submit}>
			<h2>New delivery arrived</h2>
			<div class="inv-fields">
				<label class="field">Shop <select class="input" name="shopId">{#each data.shops as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></label>
				{#if options.length}<label class="field">Option <select class="input" name="variantId">{#each options as v (v.id)}<option value={v.id}>{v.name}</option>{/each}</select></label>{/if}
				<label class="field">How many arrived <input class="input" name="quantity" type="number" min="1" required /></label>
				<label class="field">Expiry date (if it has one) <DateField name="expiresOn" min={today()} /></label>
				<label class="field">Batch number (if it has one) <input class="input" name="batchNumber" maxlength="30" /></label>
			</div>
			<button class="btn primary">Add to stock</button>
		</form>
		<form method="POST" action="?/count&view=stock" class="card inv-form" use:enhance={submit}>
			<h2>Fix the count</h2>
			<p class="muted">Counted the shelf and got a different number? Put it right here.</p>
			<div class="inv-fields">
				<label class="field">Shop <select class="input" name="shopId">{#each data.shops as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></label>
				{#if options.length}<label class="field">Option <select class="input" name="variantId">{#each options as v (v.id)}<option value={v.id}>{v.name}</option>{/each}</select></label>{/if}
				<label class="field">How many are on the shelf <input class="input" name="count" type="number" min="0" required /></label>
				<label class="field">Why
					<select class="input" name="reason" required>
						<option value="">Choose one</option>
						<option>Counted again</option><option>Damaged</option><option>Lost or missing</option><option>Entered wrong before</option>
					</select>
				</label>
			</div>
			<button class="btn">Save count</button>
		</form>
	</div>
{:else if view === 'batches'}
	<section class="card">
		<h2>Batches &amp; expiry</h2>
		{#if batches.length === 0}
			<p class="muted">No batches for this product. Add an expiry date or batch number with your next delivery.</p>
		{:else}
			<ul class="lines">
				{#each batches as batch (batch.id)}
					{@const dates = batch.expiresOn ? freshness(batch.expiresOn, p.warnDays) : 'good'}
					<li>
						<span>
							{batch.expiresOn ? `Expires ${prettyDay(batch.expiresOn)}` : 'No expiry date'}
							<span class="hint">{[batch.number ? `Batch ${batch.number}` : '', optionName(batch.variantId), shopName(batch.shopId), `${batch.quantity} left`].filter(Boolean).join(' · ')}</span>
						</span>
						<span class="row">
							<span class="badge" class:ok={dates === 'good'} class:warn={dates === 'soon'} class:bad={dates === 'expired'}>{freshnessLabel[dates]}</span>
							{#if data.canEdit}
								<form method="POST" action="?/discard&view=batches" use:enhance={submit} onsubmit={(e) => { if (!confirm(`Take these ${batch.quantity} off your shelves?`)) e.preventDefault(); }}>
									<input type="hidden" name="batchId" value={batch.id} />
									<button class="btn small danger">Remove</button>
								</form>
							{/if}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{:else if view === 'history'}
	<section class="card">
		<h2>History</h2>
		{#if p.activity?.length}
			<ul class="lines">
				{#each p.activity as a, i (i)}
					<li>
						<span>{words[a.kind]}<span class="hint">{[optionName(a.variantId), shopName(a.shopId), a.note, ago(a.at)].filter(Boolean).join(' · ')}</span></span>
						<b>{sign[a.kind]}{a.quantity}</b>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">Nothing yet.</p>
		{/if}
	</section>
{:else}
	<form method="POST" action="?/details&view=edit" class="card inv-form" use:enhance={submit}>
		<h2>Edit product</h2>
		{#key p.id}<DetailFields product={p} money={data.money} />{/key}
		<button class="btn primary">Save changes</button>
	</form>
	<form method="POST" action="?/option&view=edit" class="card inv-form" use:enhance={submit}>
		<h2>Options like size or colour</h2>
		{#if options.length}<p class="inv-tags">{#each options as v (v.id)}<span class="inv-tag">{v.name}</span>{/each}</p>{/if}
		<div class="inv-fields">
			{#if !options.length}<label class="field">What do you call the one you have now? <input class="input" name="currentName" placeholder="Small" required /></label>{/if}
			<label class="field">New option <input class="input" name="label" placeholder="Large" required /></label>
			<label class="field">Its price, if different (Rs) <input class="input" name="price" inputmode="decimal" /></label>
		</div>
		<button class="btn">Add option</button>
	</form>
{/if}

<style>
	.top { display: grid; gap: 16px; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); align-items: start; }
	.hero { display: block; aspect-ratio: 4 / 3; border-radius: var(--r-card); overflow: hidden; border: 1px solid var(--border); }
	@media (max-width: 700px) { .top { grid-template-columns: minmax(0, 1fr); } }
	.scroll { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; }
	th, td { text-align: left; padding: 12px; border-bottom: 1px solid var(--border-subtle); white-space: nowrap; }
	th span { display: block; }
	.lines { list-style: none; margin: 0; padding: 0; display: grid; }
	li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border-subtle); }
	li:last-child { border-bottom: 0; }
	li > span:first-child { display: grid; min-width: 0; }
</style>
