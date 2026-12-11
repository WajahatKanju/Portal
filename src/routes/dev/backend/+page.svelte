<script lang="ts">
	import { enhance } from '$app/forms';
	import { appPath } from '../../../lib/paths';
	import { formatMinor } from '../../../lib/shop/monitor';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const shopId = $derived(data.shop?.id ?? '');

	function shortTime(value: string | null): string {
		if (!value) return '—';
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
	}
</script>

<svelte:head><title>Backend console · Portal</title></svelte:head>

<header class="enter">
	<a class="hint" href={appPath('/shops')}>← My shops</a>
	<h2>Backend console</h2>
	<p class="muted">
		Reads the same live snapshot the shop page uses, and writes through the portal management
		routes. Built for checking the local mocks; every action reports what the server answered.
	</p>
</header>

{#if form?.message}<p class="banner" role="status">{form.message}</p>{/if}

{#if data.shops.length > 1}
	<nav class="row wrap" aria-label="Choose a shop">
		{#each data.shops as shop (shop.id)}
			<a class="btn" class:primary={shop.id === shopId} href="?shop={encodeURIComponent(shop.id)}">
				{shop.name}
			</a>
		{/each}
	</nav>
{/if}

{#if !data.shop}
	<p class="banner" role="alert">{data.failure ?? 'This business has no shops yet.'}</p>
{:else}
	<section class="card enter" style="--i: 1">
		<div class="row spread">
			<h3>{data.shop.name}</h3>
			<span class="badge" class:ok={data.data?.status === 'live'}>
				<i class="dot"></i>{data.data?.status ?? 'unavailable'}
			</span>
		</div>
		<p class="hint">Shop {data.shop.id}</p>
		{#if data.dataFailure}
			<p class="banner" role="alert">{data.dataFailure}</p>
		{:else if data.data}
			<p class="muted">
				Last seen {shortTime(data.data.lastSeenAt)} · as of {shortTime(data.data.asOf)} ·
				{data.data.orders.length} orders · {data.data.inventory.length} stock rows
			</p>
			<div class="row wrap">
				{#each data.data.summary as total (total.currency)}
					<span class="badge ok">
						{formatMinor(total.currency, total.totalMinor)} · {total.orderCount} orders ·
						avg {formatMinor(total.currency, total.averageMinor)}
					</span>
				{/each}
			</div>
		{/if}
	</section>

	<div class="grid two">
		<section class="card enter" style="--i: 2">
			<h3>Record a sale</h3>
			<p class="muted">Pushes a sale into the monitor feed and takes the units off the shelf.</p>
			<form method="POST" action="?/sale" use:enhance>
				<input type="hidden" name="shopId" value={shopId} />
				<label>SKU <input class="input" name="sku" value="NB-A5" /></label>
				<label>Name <input class="input" name="name" value="A5 notebook" /></label>
				<div class="row">
					<label>Quantity <input class="input" name="quantity" type="number" min="1" max="99" value="1" /></label>
					<label>Unit (minor) <input class="input" name="unit" type="number" min="0" value="500" /></label>
				</div>
				<button class="btn primary" type="submit">Record sale</button>
			</form>
		</section>

		<section class="card enter" style="--i: 3">
			<h3>Orders</h3>
			{#if !data.data?.orders.length}
				<p class="muted">No orders in the recent feed.</p>
			{:else}
				<ul class="plain">
					{#each data.data.orders as order (order.orderId)}
						<li>
							<div class="row spread">
								<strong>{order.orderId}</strong>
								<span>{formatMinor(order.currency, order.totalMinor)}</span>
							</div>
							<span class="hint">
								{order.status} · {order.customer}
								{order.paymentMethod ? ` · ${order.paymentMethod}` : ''} · {shortTime(order.occurredAt)}
							</span>
							{#if order.lines.length}
								<ul class="plain lines">
									{#each order.lines as line (line.sku)}
										<li>{line.quantity} × {line.name} ({formatMinor(order.currency, line.unitPriceMinor)})</li>
									{/each}
								</ul>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="card enter" style="--i: 4">
		<h3>Inventory</h3>
		{#if !data.data?.inventory.length}
			<p class="muted">No stock rows in the snapshot.</p>
		{:else}
			<table>
				<thead>
					<tr><th>SKU</th><th>Name</th><th>Location</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Adjust</th></tr>
				</thead>
				<tbody>
					{#each data.data.inventory as item (item.sku + item.location)}
						<tr class:low={item.lowStock}>
							<td><code>{item.sku}</code></td>
							<td>{item.name}</td>
							<td>{item.location}</td>
							<td>{item.onHand}</td>
							<td>{item.reserved}</td>
							<td>{item.available}{item.lowStock ? ' · low' : ''}</td>
							<td>
								<form method="POST" action="?/stock" use:enhance class="row">
									<input type="hidden" name="shopId" value={shopId} />
									<input type="hidden" name="sku" value={item.sku} />
									<select class="input" name="mode" aria-label="Adjust mode for {item.sku}">
										<option value="delta">±</option>
										<option value="set">=</option>
									</select>
									<input class="input tiny" name="amount" type="number" value="1" aria-label="Amount for {item.sku}" />
									<button class="btn" type="submit">Apply</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<section class="card enter" style="--i: 5">
		<h3>Staff</h3>
		{#if data.staffFailure}
			<p class="muted">{data.staffFailure}</p>
		{:else if !data.staff?.length}
			<p class="muted">No staff records.</p>
		{:else}
			<table>
				<thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Status</th><th>PIN</th><th>Actions</th></tr></thead>
				<tbody>
					{#each data.staff as member (member.id)}
						<tr>
							<td>{member.name}</td>
							<td>{member.role}</td>
							<td>{member.phone}</td>
							<td>{member.active ? 'active' : 'inactive'}</td>
							<td>{member.pinSet ? 'set' : 'not set'}</td>
							<td>
								<form method="POST" action="?/staff" use:enhance class="row">
									<input type="hidden" name="shopId" value={shopId} />
									<input type="hidden" name="staffId" value={member.id} />
									<button class="btn" name="op" value={member.active ? 'deactivate' : 'activate'} type="submit">
										{member.active ? 'Deactivate' : 'Activate'}
									</button>
									<button class="btn" name="op" value="reset-pin" type="submit">Reset PIN</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<section class="card enter" style="--i: 6">
		<h3>JSON endpoints</h3>
		<p class="muted">The same data the UI can fetch:</p>
		<ul class="plain">
			<li><code>GET /api/shops/{shopId}/data</code> — status, orders, inventory, totals, notifications</li>
			<li><code>GET /api/shops/{shopId}/orders?status=settled&amp;limit=10</code></li>
			<li><code>GET /api/shops/{shopId}/orders/ORDER-1001</code></li>
			<li><code>POST /api/shops/{shopId}/inventory</code> — <code>{'{ "sku": "NB-A5", "delta": 5 }'}</code></li>
			<li><code>GET /api/shops/{shopId}/staff</code></li>
			<li><code>PATCH /api/shops/{shopId}/staff/STF_ID</code> — <code>{'{ "active": false }'}</code></li>
			<li><code>POST /api/shops/{shopId}/staff/STF_ID/reset-pin</code></li>
			<li><code>GET /api/shops/{shopId}/summary</code></li>
		</ul>
	</section>
{/if}

<style>
	h2,
	h3,
	p {
		margin-block: 0 6px;
	}

	label {
		display: grid;
		gap: 4px;
		font-size: 0.85rem;
		color: var(--muted, #8b8b8b);
	}

	.wrap {
		flex-wrap: wrap;
	}

	.two {
		display: grid;
		gap: 16px;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}

	th,
	td {
		text-align: left;
		padding: 6px 8px;
		border-bottom: 1px solid var(--line, #2a2a2a);
		vertical-align: middle;
	}

	tr.low td {
		color: var(--warn, #d08b2c);
	}

	.tiny {
		width: 5rem;
	}

	.plain {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.lines {
		margin-top: 4px;
		padding-left: 12px;
		font-size: 0.85rem;
	}
</style>
