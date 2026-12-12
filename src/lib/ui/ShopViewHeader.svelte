<script lang="ts">
	import { syncStatusLabel } from '../shop/format';
	import type { Freshness } from '../shop/view-load';
	import Time from './Time.svelte';

	let {
		shopId,
		shopName,
		title,
		freshness,
		failure,
		code,
		backHref = null,
		backLabel = null
	}: {
		shopId: string;
		shopName: string;
		title: string;
		freshness: Freshness | null;
		failure: string | null;
		code: string | null;
		backHref?: string | null;
		backLabel?: string | null;
	} = $props();
</script>

<header class="enter">
	<a class="hint" href={backHref ?? `/shops/${shopId}`}>← {backLabel ?? shopName}</a>
	<h2>{title}</h2>
	{#if freshness}
		<p class="hint">
			<span
				class="badge"
				class:ok={freshness.status === 'live'}
				class:warn={freshness.status !== 'live'}
				role="status"><i class="dot"></i>{syncStatusLabel[freshness.status]}</span
			>
			Data as of <Time iso={freshness.asOf} />. POS last seen <Time iso={freshness.lastSeenAt} />.
		</p>
	{/if}
</header>

{#if failure}<p class="banner" role="alert">{failure}</p>{/if}

{#if code === 'mfa_required'}
	<section class="card enter" style="--i: 1">
		<h3>Sign in with your authenticator</h3>
		<p class="muted">
			Shop data is only shown to owners who signed in with their authenticator code.
		</p>
		<a class="btn primary" href="/account">Finish account setup</a>
	</section>
{/if}
