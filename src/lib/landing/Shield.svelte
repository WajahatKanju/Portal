<script lang="ts">
	import { reveal } from '../ui/reveal';

	const rings = [110, 94, 78, 62, 46, 30];
</script>

<div class="shield" use:reveal>
	<svg viewBox="0 0 240 240" role="img" aria-label="Six layers of protection around your shop">
		{#each rings as r, n (r)}
			<circle class="ring" cx="120" cy="120" {r} pathLength="100" style="--n: {n}" />
		{/each}
		<path class="shop" d="M108 118v14h24v-14M106 118l4-12h20l4 12z" />
	</svg>
	<p>Six layers stand between a stranger and your shop.</p>
</div>

<style>
	.shield { display: grid; justify-items: center; gap: 12px; text-align: center; }
	svg { width: min(320px, 100%); }
	.ring { fill: none; stroke: var(--primary); stroke-width: 5; stroke-linecap: round; stroke-dasharray: 82 18; transform-origin: 120px 120px; animation: turn calc(14s + var(--n) * 3s) linear infinite, glow 6s ease-in-out calc(var(--n) * 0.5s) infinite; }
	.ring:nth-of-type(even) { animation-direction: reverse, normal; }
	.shop { fill: none; stroke: var(--primary); stroke-width: 2.5; stroke-linejoin: round; }
	p { margin: 0; font-weight: 700; }
	@keyframes turn { to { rotate: 360deg; } }
	@keyframes glow { 0%, 100% { opacity: 0.35; } 40% { opacity: 1; } }
	@media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
</style>
