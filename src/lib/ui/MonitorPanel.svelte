<script lang="ts">
	import { onMount } from 'svelte';
	import { createMonitorClient, formatMinor, monitorUrl, type MonitorSnapshot, type MonitorState } from '../shop/monitor';
	import type { MonitorAccess } from '../shop/monitor-access';

	let { monitor }: { monitor?: MonitorAccess } = $props();

	let snapshot = $state<MonitorSnapshot | null>(null);
	let connection = $state<MonitorState>('connecting');

	const labels: Record<MonitorState, string> = {
		connecting: 'Connecting…',
		live: 'Live',
		reconnecting: 'Reconnecting…',
		denied: 'Access ended. Sign in again.',
		stopped: 'Stopped'
	};
	const freshness = $derived(
		snapshot?.status === 'live' ? 'Live' : snapshot?.status === 'catching-up' ? 'Catching up' : 'Last synced'
	);
	const statusText = $derived(connection === 'live' && snapshot ? freshness : labels[connection]);
	const notifications = $derived(
		snapshot?.recentNotifications.filter((n) => n.status === 'queued' || n.status === 'sent' || n.status === 'delivered') ?? []
	);

	onMount(() => {
		const access = monitor;
		if (!access || access.state !== 'ok') return;
		const client = createMonitorClient({
			url: monitorUrl(location, access.scope.shop),
			scope: access.scope,
			onSnapshot: (next) => (snapshot = next),
			onState: (next) => (connection = next)
		});
		client.start();
		return () => client.stop();
	});
</script>

{#if monitor}
	<section class="card enter" style="--i: 2" aria-labelledby="monitor-title">
		<h3 id="monitor-title">Live sales</h3>
		{#if monitor.state === 'ok'}
			<p class="hint" role="status" data-testid="monitor-state">{statusText}</p>
			{#if snapshot}
				<ul data-testid="monitor-totals">
					{#each Object.entries(snapshot.totalsMinor) as [currency, total] (currency)}
						<li>{formatMinor(currency, total)}</li>
					{/each}
				</ul>
				{#if snapshot.recentSales.length}
					<ul data-testid="monitor-sales">
						{#each snapshot.recentSales as sale (sale.orderId)}
							<li>{sale.orderId} · {formatMinor(sale.currency, sale.totalMinor)}</li>
						{/each}
					</ul>
				{:else}
					<p class="muted">No sales yet.</p>
				{/if}
				{#if notifications.length}
					<ul data-testid="monitor-messages">
						{#each notifications as n (n.eventId)}
							<li>{n.kind} · {n.orderId} · {n.status} · to {n.recipientHint || '—'}</li>
						{/each}
					</ul>
				{:else if snapshot}
					<p class="muted">No messages yet.</p>
				{/if}
			{:else}
				<p class="muted">Waiting for the first update…</p>
			{/if}
		{:else if monitor.state === 'needs_mfa'}
			<p class="banner" role="alert" data-testid="monitor-blocked">
				Live sales need a sign-in with your authenticator code. Sign out, then sign in again and enter the code.
			</p>
		{:else if monitor.state === 'signed_out'}
			<p class="banner" role="alert" data-testid="monitor-blocked">Your session ended. Sign in again.</p>
		{:else if monitor.state === 'denied'}
			<p class="banner" role="alert" data-testid="monitor-blocked">This session cannot read this shop's live data.</p>
		{:else}
			<p class="banner" role="alert" data-testid="monitor-blocked">{monitor.message}</p>
		{/if}
	</section>
{/if}
