<script module lang="ts">
	export interface HRow { label: string; value: number; display: string; sub?: string; href?: string; tone?: 'ok' | 'warn' | 'bad' }
</script>

<script lang="ts">
	import './charts.css';

	let { rows, empty = 'Nothing to show yet.' }: { rows: HRow[]; empty?: string } = $props();
	const max = $derived(Math.max(1, ...rows.map((r) => r.value)));
</script>

{#if rows.length === 0}
	<p class="muted">{empty}</p>
{:else}
	<ol class="h">
		{#each rows as r, i (r.label + i)}
			<li style="--d:{Math.min(i * 50, 600)}ms">
				<div class="top">
					<span class="name">{#if r.href}<a href={r.href}>{r.label}</a>{:else}{r.label}{/if}</span>
					<b>{r.display}</b>
				</div>
				<div class="track"><i class={r.tone} style="width:{(r.value / max) * 100}%"></i></div>
				{#if r.sub}<span class="sub">{r.sub}</span>{/if}
			</li>
		{/each}
	</ol>
{/if}

<style>
	.h { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
	li { display: grid; gap: 5px; }
	.top { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
	.name { min-width: 0; overflow-wrap: anywhere; font-weight: 600; font-size: 0.92rem; }
	.name a { color: inherit; text-decoration: none; }
	.name a:hover { color: var(--primary); }
	b { font-variant-numeric: tabular-nums; white-space: nowrap; font-size: 0.92rem; }
	.track { height: 8px; border-radius: 99px; background: var(--alt); overflow: hidden; }
	.track i { display: block; height: 100%; border-radius: 99px; background: var(--c1); transform-origin: left; animation: fill 0.9s var(--ease) both; animation-delay: var(--d); }
	.track i.ok { background: var(--success); }
	.track i.warn { background: var(--warning); }
	.track i.bad { background: var(--danger); }
	.sub { color: var(--muted); font-size: 0.78rem; }
	@keyframes fill { from { transform: scaleX(0); } }
</style>
