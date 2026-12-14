<script lang="ts">
	import { onMount } from 'svelte';
	import { pinnedScroll } from '../ui/pinned-scroll';
	import { captionAt, runningTotal } from './story';
	import LandingIcon from './LandingIcon.svelte';

	// One sale reaches the whole shop, driven by scroll.
	const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
	const ez = (x: number) => 1 - Math.pow(1 - x, 3);
	const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

	let p = $state(1); // the finished picture is the default
	let live = $state(false);
	let railEl: HTMLElement | undefined = $state();
	let stickEl: HTMLElement | undefined = $state();

	const e = (a: number, b: number) => ez(clamp01((p - a) / (b - a)));
	const hot = (a: number, b: number) => p > a && p < b + 0.05;
	const dim = (a: number, b: number) => 0.72 + 0.28 * e(a, b);

	const rcpt: [string, number, number][] = [['Rice 2 kg', 360, 0.02], ['Cooking oil 1 L', 420, 0.06], ['Tea 250 g', 120, 0.1]];
	const shelf = [{ n: 'Rice', a: 82, b: 74 }, { n: 'Cooking oil', a: 26, b: 9 }, { n: 'Tea', a: 56, b: 50 }];
	const rank = [{ n: 'Rice', a: 64, b: 64 }, { n: 'Cooking oil', a: 52, b: 78 }, { n: 'Tea', a: 38, b: 38 }];
	const daybars = [48, 55, 42, 60, 52, 66];
	const wires: [string, number, number][] = [
		['M385 240 C 300 240 300 130 242 130', 0.2, 0.32],
		['M130 206 L 130 254', 0.36, 0.46],
		['M385 400 C 300 400 300 520 242 520', 0.3, 0.42],
		['M615 240 C 700 240 700 130 758 130', 0.2, 0.3],
		['M615 320 C 680 320 700 330 758 330', 0.26, 0.36],
		['M615 400 C 700 400 700 520 758 520', 0.36, 0.48],
		['M500 452 L 500 508', 0.56, 0.64]
	];

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		live = true;
		const wide = matchMedia('(min-width: 880px)');
		let raf = 0;
		const calc = () => {
			raf = 0;
			if (!railEl || !stickEl) return;
			if (wide.matches) {
				const rail = railEl.getBoundingClientRect();
				const pinned = pinnedScroll({
					railTop: rail.top,
					railHeight: rail.height,
					stageHeight: stickEl.offsetHeight,
					viewportHeight: innerHeight
				});
				stickEl.style.top = `${pinned.top}px`;
				p = pinned.progress;
			} else {
				stickEl.style.top = '';
				const s = stickEl.getBoundingClientRect();
				p = clamp01((innerHeight * 0.92 - s.top) / (s.height * 0.95));
			}
		};
		const kick = () => { if (!raf) raf = requestAnimationFrame(calc); };
		addEventListener('scroll', kick, { passive: true });
		addEventListener('resize', kick);
		wide.addEventListener('change', kick); // rotating a tablet switches layout
		calc();
		return () => {
			removeEventListener('scroll', kick);
			removeEventListener('resize', kick);
			wide.removeEventListener('change', kick);
			cancelAnimationFrame(raf);
		};
	});
</script>

<div class="wrap rail" class:live bind:this={railEl}>
	<div class="stick" bind:this={stickEl}>
		<p class="sr-only">One Rs 850 sale is rung up. Stock goes down, the cash drawer goes up, the customer’s history grows, best sellers and today’s total update, a supplier reorder is suggested and a WhatsApp receipt is sent. Nothing is typed twice.</p>
		<div class="rb" aria-hidden="true">
			{#snippet okb(b: number)}<i class="okb" style="opacity: {e(b, b + 0.03)}">✓</i>{/snippet}
			<p class="cue" style="opacity: {1 - e(0, 0.05)}">Scroll ↓</p>

			<svg class="wires" viewBox="0 0 1000 640">
				{#each wires as [d, a, b] (d)}
					{@const t = e(a, b)}
					<path class="wire0" {d} />
					<path class="wire1" {d} pathLength="1" style="stroke-dashoffset: {1 - t}" />
					<circle class="spark" r="6" style="offset-path: path('{d}'); offset-distance: {t * 100}%; opacity: {t > 0 && t < 1 ? 1 : 0}" />
				{/each}
			</svg>

			<div class="w receipt" class:hot={hot(0, 0.18)} style="--x: 500; --y: 320">
				<header><span>Counter 2</span><b>Sale</b></header>
				<ul>
					{#each rcpt as [name, v, a] (name)}
						<li style="opacity: {e(a, a + 0.03)}; translate: 0 {(1 - e(a, a + 0.03)) * 8}px"><span>{name}</span><b>{v}</b></li>
					{/each}
					<li class="offer" style="opacity: {e(0.12, 0.15)}"><span>Offer applied</span><b>−50</b></li>
				</ul>
				<div class="tot"><span>Total</span><strong>Rs {fmt(runningTotal(p))}</strong></div>
				<i class="stamp" style="opacity: {e(0.17, 0.19)}; scale: {1.5 - 0.5 * e(0.17, 0.19)}">PAID</i>
			</div>

			<div class="w" class:hot={hot(0.2, 0.34)} style="--x: 130; --y: 130; opacity: {dim(0.2, 0.34)}">
				<h4><LandingIcon name="bars" />Stock</h4>
				{#each shelf as s (s.n)}
					{@const v = s.a - (s.a - s.b) * e(0.22, 0.34)}
					<div class="row2"><span>{s.n}</span><div class="track"><i class:low={v < 14} style="width: {v}%"></i></div></div>
				{/each}
				{@render okb(0.34)}
			</div>

			<div class="w" class:hot={hot(0.38, 0.56)} style="--x: 130; --y: 330; opacity: {dim(0.38, 0.5)}">
				<h4><LandingIcon name="truck" />Supplier</h4>
				<p class="sug" style="opacity: {e(0.4, 0.46)}"><b>Reorder: cooking oil</b><small>Drafted for you</small></p>
				<div class="road2"><span style="left: {e(0.46, 0.62) * 78}%"><LandingIcon name="truck" /></span></div>
				{@render okb(0.58)}
			</div>

			<div class="w" class:hot={hot(0.3, 0.44)} style="--x: 130; --y: 520; opacity: {dim(0.3, 0.44)}">
				<h4><LandingIcon name="trophy" />Best sellers</h4>
				{#each rank as r (r.n)}
					<div class="row2"><span>{r.n}</span><div class="track"><i style="width: {r.a + (r.b - r.a) * e(0.32, 0.44)}%"></i></div></div>
				{/each}
				{@render okb(0.44)}
			</div>

			<div class="w" class:hot={hot(0.2, 0.32)} style="--x: 870; --y: 130; opacity: {dim(0.2, 0.32)}">
				<h4><LandingIcon name="wallet" />Cash drawer</h4>
				<strong class="big">Rs {fmt(85400 + 850 * e(0.22, 0.32))}</strong>
				<span class="coin" style="opacity: {e(0.2, 0.24) * (1 - e(0.3, 0.34))}; translate: 0 {(e(0.22, 0.3) - 1) * 22}px">+850</span>
				{@render okb(0.32)}
			</div>

			<div class="w" class:hot={hot(0.26, 0.38)} style="--x: 870; --y: 330; opacity: {dim(0.26, 0.38)}">
				<h4><LandingIcon name="people" />Customer</h4>
				<div class="who"><i>S</i><span><b>Sana</b><small>{Math.round(14 + e(0.28, 0.36))} visits</small></span></div>
				<strong class="mid">Rs {fmt(18400 + 850 * e(0.28, 0.38))}</strong>
				{@render okb(0.38)}
			</div>

			<div class="w" class:hot={hot(0.36, 0.5)} style="--x: 870; --y: 520; opacity: {dim(0.36, 0.5)}">
				<h4><LandingIcon name="calendar" />Today</h4>
				<strong class="big">Rs {fmt(47400 + 850 * e(0.38, 0.5))}</strong>
				<div class="mini">
					{#each daybars as h, k (k)}<i style="height: {h}%"></i>{/each}
					<i class="today" style="height: {58 + 20 * e(0.38, 0.5)}%"></i>
				</div>
				{@render okb(0.5)}
			</div>

			<div class="w wa" class:hot={hot(0.56, 0.74)} style="--x: 500; --y: 560; opacity: {dim(0.56, 0.66)}">
				<h4><LandingIcon name="chat" />WhatsApp</h4>
				<div class="chatrow">
					<span class="typing" style="opacity: {e(0.56, 0.6) * (1 - e(0.63, 0.65))}"><i></i><i></i><i></i></span>
					<p class="bub" style="opacity: {e(0.64, 0.68)}; translate: 0 {(1 - e(0.64, 0.68)) * 8}px">Thanks Sana! Your receipt: Rs 850. <b class="ticks" class:blue={p > 0.76}>✓✓</b></p>
				</div>
				{@render okb(0.76)}
			</div>
		</div>
		<p class="storycap" aria-hidden="true">{captionAt(p)}</p>
		<div class="prog" aria-hidden="true"><i style="width: {p * 100}%"></i></div>
	</div>
</div>

<style>
	.rail { gap: 0; justify-items: center; }
	.stick { align-self: start; width: 100%; display: grid; gap: 14px; }
	.rb { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; width: 100%; margin-inline: auto; }
	.rb .receipt, .rb .wa { grid-column: 1 / -1; }
	.wires, .cue, .prog { display: none; }
	.w { position: relative; display: grid; gap: 8px; align-content: start; min-width: 0; padding: 14px 16px; border-radius: 20px; background: var(--tile); border: 1px solid var(--border-subtle); transition: box-shadow 0.3s var(--ease), border-color 0.3s; }
	.w.hot { border-color: var(--border-gold); box-shadow: 0 0 0 1px var(--border-gold), 0 18px 36px -22px var(--glow); }
	.w h4 { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--muted); font-size: 1em; font-weight: 700; }
	.w h4 :global(.icon) { width: 1.3em; height: 1.3em; }
	.okb { position: absolute; top: 10px; right: 12px; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--success-tint); color: var(--success); font-size: 0.7rem; font-style: normal; font-weight: 800; }
	.big { font-size: 1.6em; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.mid { font-size: 1.2em; font-variant-numeric: tabular-nums; }
	.row2 { display: grid; grid-template-columns: 5.4em 1fr; gap: 8px; align-items: center; font-weight: 600; }
	.row2 :global(.track) { height: 9px; }
	.receipt header { display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px dashed var(--border); color: var(--muted); font-weight: 700; }
	.receipt ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.receipt li { display: flex; justify-content: space-between; gap: 10px; }
	.receipt .offer { color: var(--success); font-weight: 700; }
	.tot { display: flex; justify-content: space-between; align-items: baseline; padding-top: 8px; border-top: 1px dashed var(--border); }
	.tot strong { font-size: 1.7em; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.stamp { position: absolute; bottom: 14px; left: 32%; rotate: -12deg; padding: 2px 10px; border: 2px solid var(--success); border-radius: 8px; color: var(--success); font-style: normal; font-weight: 800; letter-spacing: 0.08em; }
	.sug { display: grid; gap: 2px; margin: 0; }
	.sug small { color: var(--muted); }
	.road2 { position: relative; height: 22px; border-bottom: 2px dashed var(--border-gold); }
	.road2 span { position: absolute; bottom: -2px; display: block; width: 22px; height: 22px; }
	.road2 :global(.icon) { width: 22px; height: 22px; }
	.coin { position: absolute; right: 16px; top: 44px; padding: 2px 10px; border-radius: 999px; background: var(--primary); color: var(--on-primary); font-size: 0.8em; font-weight: 800; }
	.who { display: flex; align-items: center; gap: 10px; }
	.who i { display: grid; place-items: center; width: 2.2em; height: 2.2em; border-radius: 50%; background: var(--primary-tint); color: var(--primary); font-style: normal; font-weight: 800; }
	.who span { display: grid; }
	.who small { color: var(--muted); font-variant-numeric: tabular-nums; }
	.mini { display: flex; align-items: flex-end; gap: 4px; height: 44px; }
	.mini i { flex: 1; border-radius: 4px 4px 2px 2px; background: var(--primary-tint); }
	.mini i.today { background: var(--primary); }
	.chatrow { display: grid; }
	.chatrow > * { grid-area: 1 / 1; }
	.typing { display: flex; gap: 4px; align-items: center; width: fit-content; padding: 10px 14px; border-radius: 16px; background: var(--alt); }
	.typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: typedot 1s ease-in-out infinite; }
	.typing i:nth-child(2) { animation-delay: 0.15s; }
	.typing i:nth-child(3) { animation-delay: 0.3s; }
	@keyframes typedot { 50% { translate: 0 -4px; opacity: 0.4; } }
	.bub { width: fit-content; margin: 0; padding: 10px 14px; border-radius: 16px 16px 16px 4px; background: var(--success-tint); }
	.ticks { margin-left: 6px; color: var(--muted); }
	.ticks.blue { color: var(--success); }
	.wires { overflow: visible; pointer-events: none; }
	.wire0 { fill: none; stroke: var(--border-gold); stroke-width: 1; opacity: 0.3; }
	.wire1 { fill: none; stroke: var(--primary); stroke-width: 2; stroke-dasharray: 1; stroke-linecap: round; }
	.spark { fill: var(--primary); stroke: color-mix(in srgb, var(--primary) 35%, transparent); stroke-width: 8; paint-order: stroke; } /* flicker-fix */
	.prog { height: 3px; border-radius: 3px; background: var(--border-subtle); overflow: hidden; }
	.prog i { display: block; height: 100%; background: var(--primary); }
	.storycap { margin: 0; text-align: center; font-weight: 800; font-size: clamp(1rem, 2vw, 1.3rem); min-height: 2.6em; }

	/* Small phones: tighter cards so two fit across. */
	@media (max-width: 420px) {
		.rb { gap: 8px; }
		.w { padding: 12px; font-size: 0.85rem; }
		.row2 { grid-template-columns: 4.6em 1fr; }
	}
	@media (min-width: 880px) {
		.rail.live { height: 340svh; }
		.rail.live .stick { position: sticky; top: 16px; }
		.rb { display: block; aspect-ratio: 1000 / 640; width: min(100%, calc((100svh - 170px) * 1.5625)); container-type: inline-size; }
		.rb .w { position: absolute; left: calc(var(--x) * 0.1%); top: calc(var(--y) * 0.15625%); translate: -50% -50%; width: 22%; font-size: clamp(0.68rem, 1.3cqw, 0.92rem); }
		.rb .receipt { width: 23%; font-size: clamp(0.75rem, 1.5cqw, 1rem); }
		.rb .wa { width: 27%; }
		.wires { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
		.cue { display: block; position: absolute; left: 50%; top: 3%; translate: -50% 0; margin: 0; color: var(--muted); font-size: 0.9rem; font-weight: 700; }
		.prog { display: block; }
	}
	@media (prefers-reduced-motion: reduce) { .typing i { animation: none; } }
</style>
