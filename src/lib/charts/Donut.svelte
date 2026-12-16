<script module lang="ts">
	export interface Slice { label: string; value: number; share: number; display?: string }
</script>

<script lang="ts">
	import './charts.css';

	let { slices, center, caption, title }: { slices: Slice[]; center: string; caption: string; title: string } = $props();

	const R = 54;
	const C = 2 * Math.PI * R;
	const colors = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
	const GAP = 0.012;
	const arcs = $derived(
		slices.slice(0, 6).reduce<{ s: Slice; len: number; at: number; color: string }[]>((acc, s, i) => {
			const at = acc.length ? acc[acc.length - 1].at + acc[acc.length - 1].len + GAP * C : 0;
			acc.push({ s, len: Math.max(0, s.share * C - GAP * C), at, color: colors[i % colors.length] });
			return acc;
		}, [])
	);
	let active = $state<number | null>(null);
</script>

<figure class="donut">
	<div class="ring">
		<svg viewBox="0 0 140 140" role="img" aria-label="{title}: {slices.map((s) => `${s.label} ${Math.round(s.share * 100)}%`).join(', ')}">
			<circle cx="70" cy="70" r={R} fill="none" stroke="var(--alt)" stroke-width="16" />
			{#each arcs as a, i (a.s.label)}
				<circle
					cx="70" cy="70" r={R} fill="none" stroke={a.color} stroke-width={active === i ? 20 : 16} stroke-linecap="butt"
					stroke-dasharray="{a.len} {C}" stroke-dashoffset={-a.at} transform="rotate(-90 70 70)"
					class="arc" style="--len:{a.len}; --c:{C}; animation-delay:{i * 120}ms"
				/>
			{/each}
		</svg>
		<div class="mid">
			<b>{active !== null && arcs[active] ? `${Math.round(arcs[active].s.share * 100)}%` : center}</b>
			<span>{active !== null && arcs[active] ? arcs[active].s.label : caption}</span>
		</div>
	</div>
	<ul>
		{#each arcs as a, i (a.s.label)}
			<li>
				<button type="button" onpointerenter={() => (active = i)} onpointerleave={() => (active = null)} onfocus={() => (active = i)} onblur={() => (active = null)}>
					<i style="background:{a.color}"></i><span>{a.s.label}</span><b>{a.s.display ?? `${Math.round(a.s.share * 100)}%`}</b>
				</button>
			</li>
		{/each}
	</ul>
</figure>

<style>
	.donut { display: flex; flex-wrap: wrap; align-items: center; gap: 20px 28px; margin: 0; }
	.ring { position: relative; width: 150px; height: 150px; flex: none; }
	svg { width: 100%; height: 100%; }
	.arc { animation: sweep 0.9s var(--ease) both; transition: stroke-width 0.15s; }
	.mid { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; padding: 28px; }
	.mid b { font-size: 1.3rem; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
	.mid span { color: var(--muted); font-size: 0.72rem; line-height: 1.2; }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; flex: 1; min-width: 160px; }
	button { all: unset; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; font-size: 0.9rem; }
	button:hover, button:focus-visible { background: var(--alt); }
	button:focus-visible { outline: 2px solid var(--primary); }
	i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
	span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
	li b { font-variant-numeric: tabular-nums; }
	@keyframes sweep { from { stroke-dasharray: 0 var(--c); } }
</style>
