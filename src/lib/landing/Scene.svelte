<script lang="ts">
	/** One drawing: topic 0 to 5 (same order as `changes`), before or after. */
	let { topic, good }: { topic: number; good: boolean } = $props();
</script>

<svg viewBox="0 0 220 160" class:good aria-hidden="true">
	{#if topic === 0 && !good}
		<rect class="ink" x="45" y="20" width="100" height="125" rx="8" />
		{#each [45, 65, 85, 105, 125] as y, n (y)}<path class="tone write" style="--d: {n * 0.5}s" pathLength="1" d="M58 {y}q10-8 20 0t20 0t20 0t16 0" />{/each}
		<path class="tone float" d="M190 30a20 20 0 1 0 12 34a26 26 0 0 1-12-34Z" />
		<text class="big blink" x="178" y="125">?</text>
	{:else if topic === 0}
		{#each [40, 62, 52, 80, 100] as h, n (n)}<rect class="fill rise" style="--d: {n * 0.2}s" x={32 + n * 34} y={130 - h} width="24" height={h} rx="5" />{/each}
		<text class="big pop" style="--d: 1.2s" x="110" y="155">Rs 48,250 ✓</text>
	{:else if topic === 1}
		<path class="ink" d="M20 70h130M20 135h130M28 30v120M142 30v120" />
		{#each [0, 1, 2, 3, 4, 5] as n (n)}
			<rect class="fill {good ? 'pop' : 'vanish'}" style="--d: {good ? n * 0.2 : (5 - n) * 0.5}s" x={38 + (n % 3) * 34} y={n < 3 ? 38 : 103} width="24" height="30" rx="4" />
		{/each}
		{#if good}
			<path class="tone ring" d="M172 62v-12a16 16 0 0 1 32 0v12l6 8h-44ZM182 76h12" />
			<text class="small" x="182" y="100" style="font-size: 13px">Order now</text>
		{:else}
			<circle class="ink" cx="188" cy="80" r="14" /><path class="ink" d="M168 130a20 22 0 0 1 40 0" />
			<text class="small blink" x="188" y="50">Rice?</text>
		{/if}
	{:else if topic === 2}
		<path class="ink" d="M18 22h62v108l-10-8-10 8-11-8-11 8-10-8-10 8Z" />
		<text class="small" x="49" y="55">Bill</text><text class="big" x="49" y="85">12</text><text class="small" x="49" y="105">boxes</text>
		{#each Array.from({ length: 12 }, (_, n) => n) as n (n)}
			<rect class={n < 10 ? 'ink pop' : good ? 'missing blink' : 'none'} style="--d: {n * 0.08}s" x={100 + (n % 4) * 28} y={30 + Math.floor(n / 4) * 28} width="22" height="22" rx="3" />
		{/each}
		<text class="small pop" style="--d: 1.3s" x="150" y="140">{good ? '2 missing!' : 'Paid for 12'}</text>
	{:else if topic === 3 && !good}
		{#each [45, 110, 175] as x, n (x)}
			<circle class="ink" cx={x} cy="85" r="16" /><path class="ink" d="M{x - 24} 138a24 26 0 0 1 48 0" />
			<text class="big blink" style="--d: {n * 0.4}s" x={x} y="50">?</text>
		{/each}
	{:else if topic === 3}
		<circle class="ink" cx="55" cy="65" r="22" /><path class="ink" d="M22 135a33 36 0 0 1 66 0" />
		<text class="big" x="152" y="45">Sana</text>
		{#each [0, 1, 2, 3, 4] as n (n)}<circle class="fill pop" style="--d: {n * 0.25}s" cx={112 + n * 20} cy="70" r="7" />{/each}
		<text class="small pop" style="--d: 1.4s" x="152" y="105">15 visits</text>
		<text class="small pop" style="--d: 1.7s" x="152" y="128">Rs 19,250</text>
	{:else if topic === 4}
		<rect class="ink" x="25" y="55" width="80" height="55" rx="8" /><path class="ink" d="M50 110v20h30v-20M40 132h50" />
		<path class="ink" d="M140 45a18 18 0 0 1 34-6a16 16 0 1 1 6 30h-40a12 12 0 0 1 0-24Z" />
		{#if good}
			{#each [0, 1, 2] as n (n)}<rect class="fill send" style="--d: {n * 0.8}s" x="54" y="70" width="22" height="26" rx="3" />{/each}
			<text class="small" x="110" y="155">Saved, then sent</text>
		{:else}
			<path class="tone blink" d="M115 55l18 18m0-18l-18 18" />
			{#each [0, 1, 2] as n (n)}<rect class="fill drop" style="--d: {n * 0.8}s" x={38 + n * 20} y="68" width="16" height="22" rx="3" />{/each}
			<text class="small" x="110" y="155">Lost?</text>
		{/if}
	{:else if !good}
		<path class="tone ring" d="M55 40l20-8 16 28-14 10c8 18 18 28 34 36l10-14 28 18-10 20c-48 8-100-52-84-90Z" />
		<text class="small blink" x="150" y="45">“How is it going?”</text>
	{:else}
		<rect class="ink" x="70" y="8" width="80" height="144" rx="14" />
		{#each [30, 48, 40, 68] as h, n (n)}<rect class="fill rise" style="--d: {n * 0.25}s" x={81 + n * 15} y={110 - h} width="11" height={h} rx="3" />{/each}
		<text class="small pop" style="--d: 1.2s" x="110" y="135">Rs 48,250</text>
	{/if}
</svg>

<style>
	svg { width: 100%; height: auto; color: var(--danger); }
	svg.good { color: var(--success); }
	.ink { fill: none; stroke: var(--text); stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
	.tone { fill: none; stroke: currentColor; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
	.fill { fill: currentColor; }
	.missing { fill: none; stroke: currentColor; stroke-width: 2.5; stroke-dasharray: 4 3; }
	.none { display: none; }
	text { text-anchor: middle; font-weight: 800; }
	.big { fill: currentColor; font-size: 24px; }
	.small { fill: var(--text); font-size: 15px; }
	.pop, .rise, .vanish, .ring, .float { transform-box: fill-box; transform-origin: 50% 100%; }
	.pop { animation: pop 0.5s var(--d, 0s) backwards cubic-bezier(0.34, 1.56, 0.64, 1); }
	.rise { animation: rise 0.8s var(--d, 0s) backwards ease-out; }
	.write { stroke-dasharray: 1; animation: write 0.8s var(--d) backwards linear; }
	.vanish { animation: vanish 0.6s var(--d) forwards; }
	.blink { animation: blink 1.4s var(--d, 0s) infinite; }
	.ring { transform-origin: 50% 0; animation: ring 1.2s ease-in-out infinite; }
	.float { animation: float 3s ease-in-out infinite; }
	.send { animation: send 2.4s var(--d) infinite both; }
	.drop { animation: drop 2.4s var(--d) infinite both; }
	@keyframes pop { from { opacity: 0; scale: 0.2; } }
	@keyframes rise { from { scale: 1 0; } }
	@keyframes write { from { stroke-dashoffset: 1; } }
	@keyframes vanish { to { opacity: 0; translate: 0 12px; } }
	@keyframes blink { 50% { opacity: 0.2; } }
	@keyframes ring { 25% { rotate: 9deg; } 75% { rotate: -9deg; } }
	@keyframes float { 50% { translate: 0 -8px; } }
	@keyframes send { 0% { opacity: 0; } 15% { opacity: 1; } 100% { translate: 92px -30px; opacity: 0; } }
	@keyframes drop { 0% { opacity: 0; } 15% { opacity: 1; } 100% { translate: 0 75px; rotate: 30deg; opacity: 0; } }
	@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
