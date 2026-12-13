<script lang="ts">
	import { formatMoney } from '../../../lib/shop/format';
	import { inventory, orders, shops } from '../../../lib/mock/fixtures';
	import DataTable from '../../../lib/ui/DataTable.svelte';
	import EmptyState from '../../../lib/ui/EmptyState.svelte';
	import PageHeader from '../../../lib/ui/PageHeader.svelte';
	import StatCard from '../../../lib/ui/StatCard.svelte';
	import StatusPill from '../../../lib/ui/StatusPill.svelte';
	import Tabs from '../../../lib/ui/Tabs.svelte';
	import Time from '../../../lib/ui/Time.svelte';

	let replay = $state(0);
	let loading = $state(false);

	const added = [
		'PageHeader: one real <h1>, back link, meta and actions slots',
		'Tabs: shop sections with an animated underline',
		'StatCard, StatusPill, EmptyState, DataTable (cards on phones), NavProgress bar',
		'Tokens: spacing scale, shared radii, motion durations',
		'Banner variants: error, success, info'
	];

	const tabs = [
		{ href: '#overview', label: 'Overview' },
		{ href: '#inventory', label: 'Inventory' },
		{ href: '#orders', label: 'Orders' }
	];
	const stockCols = [
		{ key: 'name', label: 'Product' },
		{ key: 'sku', label: 'SKU' },
		{ key: 'location', label: 'Location' },
		{ key: 'onHand', label: 'On hand', num: true },
		{ key: 'available', label: 'Available', num: true },
		{ key: 'updatedAt', label: 'Updated' }
	];
	const orderCols = [
		{ key: 'orderId', label: 'Order' },
		{ key: 'occurredAt', label: 'When' },
		{ key: 'status', label: 'Status' },
		{ key: 'paymentMethod', label: 'Payment' },
		{ key: 'totalMinor', label: 'Total', num: true, value: (o: (typeof orders)[number]) => formatMoney(String(o.totalMinor), o.currency) }
	];
	const tone = { settled: 'ok', correction: 'warn', voided: 'bad' } as const;

	function simulateLoading() {
		loading = true;
		setTimeout(() => (loading = false), 1800);
	}
</script>

<svelte:head><title>Style guide · Portal (dev)</title></svelte:head>

{#key replay}
	<PageHeader title="Style guide" subtitle="Live workbench. Edit a component, save, and this page updates." back={{ href: '/', label: 'Portal' }}>
		{#snippet actions()}
			<button class="btn small" onclick={() => replay++}>Replay animations</button>
			<button class="btn small" onclick={simulateLoading}>Simulate loading</button>
		{/snippet}
	</PageHeader>

	<section class="card enter" style="--i: 1">
		<h3>What's new in this build</h3>
		<ul class="muted">
			{#each added as item (item)}<li>{item}</li>{/each}
		</ul>
	</section>

	<section class="card enter" style="--i: 2">
		<h3>Banners</h3>
		<p class="banner" role="alert">Error: could not reach the sync server.</p>
		<p class="banner success" role="status">Success: message queued.</p>
		<p class="banner info" role="status">Info: data as of a minute ago.</p>
	</section>

	<section class="card enter" style="--i: 3">
		<h3>Buttons and pills</h3>
		<div class="row">
			<button class="btn primary">Primary</button>
			<button class="btn">Default</button>
			<button class="btn danger">Danger</button>
			<button class="btn" disabled>Disabled</button>
			<button class="btn small">Small</button>
		</div>
		<div class="row">
			<StatusPill tone="ok" pulse>Live</StatusPill>
			<StatusPill tone="warn">Catching up</StatusPill>
			<StatusPill tone="bad">Disconnected</StatusPill>
			<StatusPill>Neutral</StatusPill>
		</div>
	</section>

	<section class="card enter" style="--i: 4">
		<h3>Stat cards</h3>
		<div class="stats">
			<StatCard label="Recent orders" value="24" hint="Last 24 hours" {loading} />
			<StatCard label="Sales" value={formatMoney('1250000', 'PKR')} hint="Settled only" {loading} />
			<StatCard label="Average order" value={formatMoney('52000', 'PKR')} {loading} />
		</div>
	</section>

	<section class="card enter" style="--i: 5">
		<h3>Tabs</h3>
		<Tabs items={tabs} current="#inventory" label="Demo tabs" />
	</section>

	<section class="card enter" style="--i: 6">
		<h3>Inventory table</h3>
		<DataTable columns={stockCols} rows={inventory} rowKey={(r) => r.sku} caption="Inventory">
			{#snippet cell(row, col, value)}
				{#if col.key === 'available'}
					{row.available}
					{#if row.lowStock}<StatusPill tone="warn">Low</StatusPill>{/if}
				{:else if col.key === 'updatedAt'}
					<Time iso={row.updatedAt} />
				{:else if col.key === 'sku'}
					<code>{row.sku}</code>
				{:else}
					{value}
				{/if}
			{/snippet}
		</DataTable>
	</section>

	<section class="card enter" style="--i: 7">
		<h3>Orders table</h3>
		<DataTable columns={orderCols} rows={orders} rowKey={(r) => r.orderId} caption="Orders">
			{#snippet cell(row, col, value)}
				{#if col.key === 'status'}
					<StatusPill tone={tone[row.status]}>{row.status}</StatusPill>
				{:else if col.key === 'occurredAt'}
					<Time iso={row.occurredAt} />
				{:else}
					{value}
				{/if}
			{/snippet}
		</DataTable>
		<p class="hint">Narrow the window below 640px to see rows turn into cards.</p>
	</section>

	<section class="card enter" style="--i: 8">
		<h3>Shop tiles (mock data)</h3>
		<div class="grid">
			{#each shops as shop (shop.id)}
				<article class="card interactive">
					<strong>{shop.name}</strong>
					<StatusPill tone={shop.status === 'active' ? 'ok' : 'warn'}>{shop.status}</StatusPill>
					<span class="hint">{shop.id}</span>
				</article>
			{/each}
		</div>
	</section>

	<section class="card enter" style="--i: 9">
		<h3>Form controls</h3>
		<div class="field">
			<label for="sg-text">Text input</label>
			<input id="sg-text" class="input" placeholder="Search by name or SKU" />
		</div>
		<div class="field">
			<label for="sg-bad">Invalid input</label>
			<input id="sg-bad" class="input" aria-invalid="true" value="oops" />
			<span class="error">This value is not allowed.</span>
		</div>
		<div class="field">
			<label for="sg-sel">Select</label>
			<select id="sg-sel" class="input"><option>All</option><option>Settled</option></select>
		</div>
	</section>

	<EmptyState title="No orders yet">
		Sales appear here as soon as the POS syncs them.
		{#snippet action()}<a class="btn small" href="/shops">Back to shops</a>{/snippet}
	</EmptyState>
{/key}

<style>
	.stats {
		display: grid;
		gap: var(--space-3);
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
	}
	ul {
		margin: 0;
		padding-left: 1.2rem;
		display: grid;
		gap: 4px;
	}
</style>
