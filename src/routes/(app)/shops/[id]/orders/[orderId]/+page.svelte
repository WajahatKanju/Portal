<script lang="ts">
	import '../../../../../../lib/ui/data-table.css';
	import { formatMoney, lineTotalMinor, statusTone } from '../../../../../../lib/shop/format';
	import ShopViewHeader from '../../../../../../lib/ui/ShopViewHeader.svelte';
	import Time from '../../../../../../lib/ui/Time.svelte';
	import { describeOrder, receiptNo } from '../../../../../../lib/reports/analytics';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const back = $derived(`/shops/${data.shopId}/orders`);
	const title = $derived(data.order ? describeOrder(data.order) : `Receipt #${receiptNo(data.orderId)}`);
</script>

<svelte:head><title>{title} · {data.shop?.name ?? 'Shop'} · Portal</title></svelte:head>

<ShopViewHeader
	shopId={data.shopId}
	shopName={data.shop?.name ?? 'Shop'}
	{title}
	freshness={data.freshness}
	failure={data.failure}
	code={data.code}
	backHref={back}
	backLabel="Orders"
/>

{#if data.freshness && !data.order}
	<section class="card enter" style="--i: 1">
		<h3>This order is not in the recent feed</h3>
		<p class="muted">
			The portal shows the most recent orders the POS has synced. This one may be older, or it has not synced yet.
		</p>
		<a class="btn small" href={back}>Back to orders</a>
	</section>
{:else if data.order}
	{@const order = data.order}
	<section class="card enter" style="--i: 1">
		<dl class="dt-facts">
			<div>
				<dt>Status</dt>
				<dd><span class="badge {statusTone(order.status)}"><i class="dot"></i>{order.status}</span></dd>
			</div>
			<div><dt>Receipt</dt><dd>#{receiptNo(order.orderId)}</dd></div>
			{#if order.terminalName}<div><dt>Counter</dt><dd>{order.terminalName}</dd></div>{/if}
			{#if order.cashier}<div><dt>Cashier</dt><dd>{order.cashier}</dd></div>{/if}
			<div><dt>When</dt><dd><Time iso={order.occurredAt} /></dd></div>
			{#if order.paymentMethod}<div><dt>Payment</dt><dd>{order.paymentMethod}</dd></div>{/if}
			<div><dt>Total</dt><dd>{formatMoney(order.totalMinor, order.currency)}</dd></div>
		</dl>
	</section>

	<section class="card enter" style="--i: 2">
		<h3>Items</h3>
		{#if order.lines.length === 0}
			<p class="muted">The POS did not send item details for this order.</p>
		{:else}
			<div class="dt-scroll">
				<table class="data-table">
					<thead>
						<tr>
							<th scope="col">Product</th>
							<th scope="col">SKU</th>
							<th scope="col" class="num">Quantity</th>
							<th scope="col" class="num">Unit price</th>
							<th scope="col" class="num">Line total</th>
						</tr>
					</thead>
					<tbody>
						{#each order.lines as line, index (`${line.sku}|${index}`)}
							<tr>
								<th scope="row">{line.name}</th>
								<td><code>{line.sku}</code></td>
								<td class="num">{line.quantity}</td>
								<td class="num">{formatMoney(line.unitPriceMinor, order.currency)}</td>
								<td class="num">{formatMoney(lineTotalMinor(line.unitPriceMinor, line.quantity), order.currency)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
{/if}
