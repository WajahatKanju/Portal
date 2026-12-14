<script lang="ts">
	import { loopWhileVisible, sliceAt, sunAt } from './motion';

	const moments = [
		{ t: 0, time: '9:05 am', what: 'First sale: Rs 850' },
		{ t: 0.2, time: '11:30 am', what: 'Cooking oil is running low' },
		{ t: 0.45, time: '2:15 pm', what: 'A pickup order comes in' },
		{ t: 1, time: '9:00 pm', what: 'Shop closes, total is ready' }
	];
	let t = $state(1);
	const sun = $derived(sunAt(t));
	const now = $derived(moments.filter((m) => m.t <= t + 0.001).at(-1) ?? moments[0]);
	// A short rest at closing time before the next morning.
	const play = (progress: number) => (t = Math.min(1, progress * 1.2));
</script>

<div class="day" use:loopWhileVisible={{ seconds: 12, onProgress: play }}>
	<svg viewBox="0 0 600 215" aria-hidden="true">
		<path class="arc" d="M40 190 Q300 -70 560 190" />
		<path class="ground" d="M10 190H590" />
		{#each moments as m, n (m.time)}
			{@const at = sunAt(m.t)}
			<circle class="stop" class:passed={t >= m.t} cx={at.x} cy={at.y} r="9" />
			<text x={at.x} y={n === 3 ? 210 : at.y + 28}>{m.time}</text>
		{/each}
		<circle class="sun" class:night={sliceAt(t, 4) === 3} cx={sun.x} cy={sun.y} r="17" />
	</svg>
	<p><strong>{now.time}</strong> {now.what}</p>
</div>

<style>
	.day { width: min(720px, 100%); display: grid; gap: 8px; text-align: center; }
	svg { width: 100%; height: auto; overflow: visible; }
	.arc { fill: none; stroke: var(--border-gold); stroke-width: 2; stroke-dasharray: 6 8; }
	.ground { stroke: var(--border); stroke-width: 2; }
	.stop { fill: var(--tile); stroke: var(--border-gold); stroke-width: 2.5; }
	.stop.passed { fill: var(--primary); }
	.sun { fill: var(--border-gold); filter: drop-shadow(0 0 14px var(--border-gold)); }
	.sun.night { fill: var(--text); filter: drop-shadow(0 0 10px var(--text)); }
	text { text-anchor: middle; fill: var(--muted); font-size: 15px; font-weight: 700; }
	p { margin: 0; min-height: 1.6em; font-size: 1.2rem; font-weight: 700; }
	strong { color: var(--primary); }
</style>
