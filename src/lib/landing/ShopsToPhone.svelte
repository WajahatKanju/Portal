<script lang="ts">
	const branches = [
		{ x: 60, name: 'Main Bazaar', open: true },
		{ x: 180, name: 'Saidu Road', open: true },
		{ x: 300, name: 'Fruit Stall', open: false }
	];
</script>

<svg viewBox="0 0 360 300" role="img" aria-label="Sales from every open shop arrive on one phone. Total today Rs 80,150.">
	{#each branches as b, n (b.name)}
		{@const wire = `M${b.x} 104 C ${b.x} 140, 180 125, 180 170`}
		<path class="wire" d={wire} />
		<g class="shop" class:shut={!b.open}>
			<path d="M{b.x - 28} 38v38h56V38M{b.x - 34} 38l8-22h52l8 22ZM{b.x - 8} 76V56h16v20" />
		</g>
		<text x={b.x} y="96">{b.name}</text>
		{#if b.open}<circle class="money" r="7" style="offset-path: path('{wire}'); animation-delay: {n * 0.9}s" />{/if}
	{/each}
	<rect class="phone" x="115" y="170" width="130" height="122" rx="18" />
	<text class="label" x="180" y="205">Today, all shops</text>
	<text class="total" x="180" y="243">Rs 80,150</text>
	<text class="label" x="180" y="272">✓ 1 login</text>
</svg>

<style>
	svg { width: min(520px, 100%); height: auto; }
	.wire { fill: none; stroke: var(--border-gold); stroke-width: 2; stroke-dasharray: 5 6; }
	.shop { fill: none; stroke: var(--primary); stroke-width: 2.5; stroke-linejoin: round; }
	.shut { stroke: var(--muted); }
	.phone { fill: var(--tile); stroke: var(--border-gold); stroke-width: 3; }
	text { text-anchor: middle; fill: var(--text); font-size: 13px; font-weight: 700; }
	.label { fill: var(--muted); }
	.total { font-size: 22px; font-weight: 800; fill: var(--primary); }
	.money { fill: var(--primary); animation: travel 2.7s ease-in-out infinite both; }
	@keyframes travel { from { offset-distance: 0%; } to { offset-distance: 100%; } }
	@media (prefers-reduced-motion: reduce) { .money { display: none; } }
</style>
