<script lang="ts">
	import Sparkline from './Sparkline.svelte';
	import { tween } from './tween';
	import './charts.css';

	let {
		label,
		value,
		format,
		change = null,
		invert = false,
		spark,
		hint,
		tone
	}: {
		label: string;
		value: number;
		format: (n: number) => string;
		/** Percent change against the period before; null hides it. */
		change?: number | null;
		/** True when a rise is bad news (expenses). */
		invert?: boolean;
		spark?: number[];
		hint?: string;
		tone?: 'ok' | 'warn' | 'bad';
	} = $props();

	const good = $derived(change === null ? null : invert ? change <= 0 : change >= 0);
</script>

<div class="kpi {tone ?? ''}">
	<span class="l">{label}</span>
	<strong use:tween={{ to: value, format }}>{format(value)}</strong>
	{#if change !== null}
		<span class="chip" class:up={good === true} class:down={good === false}>
			{change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(change !== 0 && Math.abs(change) < 10 ? 1 : 0)}%
			<small>vs before</small>
		</span>
	{:else if hint}
		<span class="hint">{hint}</span>
	{/if}
	{#if spark && spark.length > 1}<div class="sp"><Sparkline values={spark} /></div>{/if}
</div>

<style>
	.kpi {
		position: relative; display: grid; gap: 4px; align-content: start; padding: 16px 18px; border-radius: var(--r-card); min-width: 0;
		background: var(--card); border: 1px solid var(--border); overflow: hidden;
		transition: border-color 0.2s, transform 0.2s;
	}
	.kpi:hover { border-color: var(--border-gold); transform: translateY(-2px); }
	.kpi::before { content: ''; position: absolute; inset: 0 0 auto 0; height: 3px; background: var(--primary); opacity: 0.8; }
	.kpi.ok::before { background: var(--success); }
	.kpi.warn::before { background: var(--warning); }
	.kpi.bad::before { background: var(--danger); }
	.l { font-size: 0.78rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
	strong { font-size: clamp(1.35rem, 4.4vw, 1.9rem); line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
	.chip { justify-self: start; width: fit-content; padding: 2px 8px; border-radius: 99px; font-size: 0.76rem; font-weight: 700; background: var(--alt); color: var(--muted); }
	.chip.up { background: var(--success-tint); color: var(--success); }
	.chip.down { background: var(--danger-tint); color: var(--danger); }
	.chip small { font-weight: 500; opacity: 0.8; }
	.hint { font-size: 0.78rem; color: var(--muted); }
	.sp { margin-top: 4px; }
</style>
