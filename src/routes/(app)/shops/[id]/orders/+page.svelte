<script lang="ts">
	import '../../../../../lib/ui/data-table.css';
	import { formatMoney, statusTone } from '../../../../../lib/shop/format';
	import ShopViewHeader from '../../../../../lib/ui/ShopViewHeader.svelte';
	import Time from '../../../../../lib/ui/Time.svelte';
	import { describeOrder, receiptNo } from '../../../../../lib/reports/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let status = $state('all');
	const shown = $derived(
		status === 'all' ? data.orders : data.orders.filter((order) => order.status === status)
	);
	const showPayment = $derived(data.orders.some((order) => order.paymentMethod));
	const showCounter = $derived(data.orders.some((order) => order.terminalName));
</script>

<svelte:head><title>Orders · {data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<ShopViewHeader
	shopId={data.shopId}
	shopName={data.shop?.name ?? 'Shop'}
	title="Orders"
	freshness={data.freshness}
	failure={data.failure}
	code={data.code}
/>

{#if data.freshness}
	{#each data.summary as total (total.currency)}
		<dl class="dt-stats enter" style="--i: 1" aria-label="Recent orders in {total.currency}">
			<div><dt>Recent orders</dt><dd>{total.orderCount}</dd></div>
			<div><dt>Sales in these orders</dt><dd>{formatMoney(total.totalMinor, total.currency)}</dd></div>
			<div><dt>Average order</dt><dd>{formatMoney(total.averageMinor, total.currency)}</dd></div>
		</dl>
	{/each}

	<section class="card enter" style="--i: 2">
		{#if data.orders.length === 0}
			<h3>No orders yet</h3>
			<p class="muted">Sales appear here as soon as the POS syncs them.</p>
		{:else}
			<div class="dt-toolbar">
				<label for="order-status">Status</label>
				<select id="order-status" class="input" bind:value={status}>
					<option value="all">All</option>
					<option value="settled">Settled</option>
					<option value="correction">Correction</option>
					<option value="voided">Voided</option>
				</select>
			</div>

			{#if shown.length === 0}
				<p class="muted">No orders with that status in the recent feed.</p>
			{:else}
				<div class="dt-scroll">
					<table class="data-table">
						<thead>
							<tr>
								<th scope="col">Sale</th>
								<th scope="col">When</th>
								<th scope="col">Status</th>
								{#if showCounter}<th scope="col">Counter</th>{/if}
								{#if showPayment}<th scope="col">Payment</th>{/if}
								<th scope="col" class="num">Total</th>
							</tr>
						</thead>
						<tbody>
							{#each shown as order (order.orderId)}
								<tr>
									<th scope="row">
										<a href="/shops/{data.shopId}/orders/{encodeURIComponent(order.orderId)}">{describeOrder(order)}</a>
										<small class="muted" style="display:block;font-weight:400">Receipt #{receiptNo(order.orderId)}</small>
									</th>
									<td><Time iso={order.occurredAt} /></td>
									<td><span class="badge {statusTone(order.status)}"><i class="dot"></i>{order.status}</span></td>
									{#if showCounter}<td>{order.terminalName ?? '—'}{#if order.cashier}<small class="muted" style="display:block">{order.cashier}</small>{/if}</td>{/if}
									{#if showPayment}<td>{order.paymentMethod || '—'}</td>{/if}
									<td class="num">{formatMoney(order.totalMinor, order.currency)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="hint">
					Showing the {shown.length} most recent orders the POS has synced. Older orders are not listed here yet.
				</p>
			{/if}
		{/if}
	</section>
{/if}
