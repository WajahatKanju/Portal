<script lang="ts">
	import { onMount } from 'svelte';
	import { reveal } from '../ui/reveal';
	import { icons } from './icons';
	import { CYCLE, DOWN, POS, NODE_ICON, lans, series, sales, knowAt, caps, flagAt, agree, frameAt } from './sync-model';

	const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
	const sx = (t: number) => 16 + (t / CYCLE) * 568;
	const sy = (v: number) => 128 - ((Math.max(v, 40) - 40) / 60) * 100;

	let tm = $state(CYCLE - 2.5); // the finished, agreed picture is the default (no JS, reduced motion)
	let portrait = $state(false);
	let running = $state(false);
	let el: HTMLElement | undefined = $state();

	const pos = $derived(portrait ? POS.port : POS.land);
	const VB = $derived(portrait ? [400, 480] : [1000, 540]);
	const downA = $derived(tm >= DOWN[0] && tm < DOWN[1]);
	const flagOn = $derived(tm >= flagAt && tm < CYCLE - 0.5);
	const cap = $derived(caps.filter((c) => tm >= c[0]).pop()?.[1] ?? '');
	const agreeNow = $derived(agree(tm));
	const phoneNow = $derived(sales.filter((s) => knowAt[s.id].phone <= tm).reduce((a, s) => a + s.amt, 0));
	const realNow = $derived(sales.filter((s) => s.t <= tm).reduce((a, s) => a + s.amt, 0));
	const zone = (ids: string[]) => {
		const xs = ids.map((i) => pos[i][0]), ys = ids.map((i) => pos[i][1]);
		const px = portrait ? 38 : 56;
		const x = Math.min(...xs) - px, y = Math.min(...ys) - 54;
		return { x, y, w: Math.max(...xs) + px - x, h: Math.max(...ys) + 84 - y };
	};
	const zA = $derived(zone(['a1', 'a2', 'a3', 'hubA']));
	const zB = $derived(zone(['b1', 'b2', 'hubB']));
	const pts = $derived(series.filter((s) => s.t <= tm));
	const lineD = $derived(pts.map((s, k) => `${k ? 'L' : 'M'}${sx(s.t).toFixed(1)} ${sy(s.v).toFixed(1)}`).join(' '));
	const areaD = $derived(pts.length ? `${lineD} L${sx(pts[pts.length - 1].t).toFixed(1)} 128 L16 128 Z` : '');
	const frame = $derived(frameAt(tm, pos));

	let raf = 0, last = 0, userPaused = false, reduce = false;
	const loop = (ts: number) => {
		if (!running) return;
		tm = (tm + (last ? Math.min(0.1, (ts - last) / 1000) : 0)) % CYCLE;
		last = ts;
		raf = requestAnimationFrame(loop);
	};
	function start() {
		if (running) return;
		if (tm > CYCLE - 3) tm = 0;
		running = true; last = 0;
		raf = requestAnimationFrame(loop);
	}
	function stop() { running = false; cancelAnimationFrame(raf); }
	function toggle() {
		if (running) { userPaused = true; stop(); } else { userPaused = false; start(); }
	}
	function scrub(e: Event) {
		userPaused = true; stop();
		tm = Number((e.currentTarget as HTMLInputElement).value);
	}

	onMount(() => {
		const mq = matchMedia('(min-width: 640px)');
		const setLayout = () => (portrait = !mq.matches);
		setLayout();
		mq.addEventListener('change', setLayout);
		reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// Autoplay only while on screen, and never against the person's wishes.
		const io = new IntersectionObserver(([en]) => {
			if (en.isIntersecting && !reduce && !userPaused) start();
			else if (!en.isIntersecting) stop();
		}, { threshold: 0.25 });
		if (el) io.observe(el);
		return () => { io.disconnect(); mq.removeEventListener('change', setLayout); stop(); };
	});
</script>

<div class="wrap tile sim" bind:this={el} use:reveal>
	<p class="sr-only">Counters in the same shop find each other automatically, so they keep sharing sales even with no internet. When the internet returns, every branch and your phone catch up on their own, and if two counters sell the last item at once, both sales are kept and the shortage is flagged. Nothing is lost.</p>
	<div class="simtop">
		<p class="scap" aria-hidden="true">{cap}</p>
		<span class="badge" class:ok={agreeNow === 100} aria-hidden="true">In step <b>{agreeNow}%</b></span>
	</div>

	<svg class="mesh" viewBox="0 0 {VB[0]} {VB[1]}" aria-hidden="true">
		<rect class="zone" x={zA.x} y={zA.y} width={zA.w} height={zA.h} rx="28" />
		<text class="zl" x={zA.x + 16} y={zA.y + 24}>Branch A</text>
		<rect class="zone" x={zB.x} y={zB.y} width={zB.w} height={zB.h} rx="28" />
		<text class="zl" x={zB.x + 16} y={zB.y + 24}>Branch B</text>

		{#each lans as [a, b] (a)}
			<line class="lk" x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} />
		{/each}
		<line class="lk wan" class:cut={downA} x1={pos.hubA[0]} y1={pos.hubA[1]} x2={pos.cloud[0]} y2={pos.cloud[1]} />
		<line class="lk wan" x1={pos.hubB[0]} y1={pos.hubB[1]} x2={pos.cloud[0]} y2={pos.cloud[1]} />
		<line class="lk" x1={pos.cloud[0]} y1={pos.cloud[1]} x2={pos.phone[0]} y2={pos.phone[1]} />
		{#if downA}
			<g transform="translate({(pos.hubA[0] + pos.cloud[0]) / 2} {(pos.hubA[1] + pos.cloud[1]) / 2})">
				<circle class="xbg" r="13" /><text class="xt" y="5" text-anchor="middle">✕</text>
			</g>
		{/if}

		<circle class="pulse" cx={pos.hubA[0]} cy={pos.hubA[1]} r="9" />
		<circle class="pulse p2" cx={pos.hubB[0]} cy={pos.hubB[1]} r="9" />
		<circle class="hubdot" cx={pos.hubA[0]} cy={pos.hubA[1]} r="9" />
		<circle class="hubdot" cx={pos.hubB[0]} cy={pos.hubB[1]} r="9" />

		<text class="nl" x={pos.cloud[0] + 38} y={pos.cloud[1] + 5}>Your portal</text>
		<text class="nl" x={pos.phone[0] + 38} y={pos.phone[1] + 5}>Your phone</text>

		{#each frame.nodes as n (n.id)}
			<g class="nd" class:fresh={n.fresh}>
				<circle class="nc" cx={n.x} cy={n.y} r="25" />
				<g transform="translate({n.x - 13} {n.y - 13}) scale(1.08)"><path class="ic" d={icons[NODE_ICON[n.id]]} /></g>
				{#each n.dots as d (d.i)}
					<circle class="dt" class:miss={!d.ok} cx={n.x - 8 + (d.i % 3) * 8} cy={n.y + 40 + Math.floor(d.i / 3) * 8} r="3" />
				{/each}
			</g>
		{/each}

		{#each frame.bursts as b (b.id)}
			<circle class="burst" cx={b.x} cy={b.y} r={25 + b.q * 26} style="opacity: {0.6 * (1 - b.q)}" />
			<text class="plus" x={b.x} y={b.y - 40 - b.q * 14} text-anchor="middle" style="opacity: {1 - b.q * b.q}">+Rs {fmt(b.amt)}</text>
		{/each}

		{#each frame.pk as k (k.k)}
			<circle class="pk" cx={k.x} cy={k.y} r="5.5" style="fill: {k.c}" />
		{/each}

		{#if flagOn}
			<g transform="translate({pos.hubA[0]} {pos.hubA[1] + 34})">
				<rect class="flag" x="-62" y="-14" width="124" height="28" rx="14" /><text class="flt" y="5" text-anchor="middle">! Flagged for review</text>
			</g>
		{/if}
	</svg>

	<div class="controls">
		<button type="button" class="pp" onclick={toggle} aria-pressed={running}>{running ? 'Pause' : 'Play'}</button>
		<input type="range" min="0" max={CYCLE} step="0.05" value={tm} oninput={scrub} aria-label="Move through the story" />
	</div>

	<div class="simrow" aria-hidden="true">
		<svg class="chart2" viewBox="0 0 600 160">
			<rect class="outage" x={sx(DOWN[0])} y="14" width={sx(DOWN[1]) - sx(DOWN[0])} height="114" rx="8" />
			<text class="ol" x={(sx(DOWN[0]) + sx(DOWN[1])) / 2} y="30" text-anchor="middle">Branch A offline</text>
			<line class="base" x1="16" y1={sy(100)} x2="584" y2={sy(100)} />
			<text class="al" x="584" y={sy(100) - 6} text-anchor="end">Everyone agrees</text>
			<path class="area" d={areaD} />
			<path class="ln" d={lineD} />
			<line class="axis" x1="16" y1="128" x2="584" y2="128" />
			<circle class="cur" cx={sx(tm)} cy={sy(agreeNow)} r="5" />
			<text class="al" x="16" y="150">How closely everyone agrees, over time</text>
		</svg>
		<div class="reads">
			<p><small>Your phone shows</small><strong>Rs {fmt(phoneNow)}</strong></p>
			<p><small>Actually sold</small><strong>Rs {fmt(realNow)}</strong></p>
			<p class="gap" class:ok={phoneNow === realNow}>{phoneNow === realNow ? '✓ They match' : 'Catching up…'}</p>
		</div>
	</div>
	<ul class="lgd" aria-hidden="true">
		<li><i class="lg"></i>Knows about a sale</li>
		<li><i class="lg miss"></i>Hasn’t heard yet</li>
		<li><i class="lg pk2"></i>A sale on its way</li>
	</ul>
</div>

<style>
	.sim { gap: 20px; contain: layout paint; isolation: isolate; }
	.simtop { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
	.scap { margin: 0; min-height: 2.9em; max-width: 60ch; font-weight: 600; line-height: 1.45; }
	.badge { padding: 6px 14px; border-radius: 999px; background: var(--warning-tint); color: var(--warning); font-size: 0.85rem; font-weight: 700; font-variant-numeric: tabular-nums; transition: background 0.3s, color 0.3s; }
	.badge.ok { background: var(--success-tint); color: var(--success); }
	.mesh { width: 100%; height: auto; overflow: visible; }
	.zone { fill: var(--alt); stroke: var(--border-gold); stroke-opacity: 0.5; stroke-dasharray: 4 6; }
	.zl, .nl, .ol, .al { fill: var(--muted); font-size: 13px; font-weight: 600; }
	.zl { font-size: 14px; }
	.lk { stroke: var(--border-gold); stroke-width: 1.5; opacity: 0.55; }
	.lk.wan { stroke-width: 2; opacity: 0.75; }
	.lk.cut { stroke: var(--danger); stroke-dasharray: 6 8; opacity: 1; }
	.xbg { fill: var(--danger-tint); stroke: var(--danger); }
	.xt { fill: var(--danger); font-size: 14px; font-weight: 800; }
	.hubdot { fill: var(--primary); }
	.pulse { fill: none; stroke: var(--success); stroke-width: 1.5; transform-box: fill-box; transform-origin: center; animation: lanping 2.4s ease-out infinite; }
	.pulse.p2 { animation-delay: 1.2s; }
	@keyframes lanping { from { transform: scale(1); opacity: 0.7; } to { transform: scale(4); opacity: 0; } }
	.nc { fill: var(--tile); stroke: var(--warning); stroke-width: 2; transition: stroke 0.3s; }
	.fresh .nc { stroke: var(--success); }
	.ic { fill: none; stroke: var(--primary); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
	.dt { fill: var(--primary); }
	.dt.miss { fill: none; stroke: var(--warning); stroke-width: 1.4; }
	.pk { stroke: color-mix(in srgb, var(--primary) 35%, transparent); stroke-width: 5; paint-order: stroke; }
	.burst { fill: none; stroke: var(--primary); stroke-width: 2; }
	.plus { fill: var(--primary); font-size: 15px; font-weight: 800; }
	.flag { fill: var(--warning-tint); stroke: var(--warning); }
	.flt { fill: var(--warning); font-size: 12px; font-weight: 800; }

	.controls { display: flex; align-items: center; gap: 14px; }
	.pp { flex: none; min-width: 84px; min-height: 44px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--primary); color: var(--on-primary); font: inherit; font-size: 0.9rem; font-weight: 700; cursor: pointer; transition: scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
	.pp:active { scale: 0.94; }
	.controls input { flex: 1; min-width: 0; height: 44px; accent-color: var(--primary); cursor: pointer; }

	.simrow { display: grid; gap: 20px; align-items: center; }
	@media (min-width: 760px) { .simrow { grid-template-columns: minmax(0, 1fr) 220px; } }
	.chart2 { width: 100%; height: auto; }
	.outage { fill: var(--danger-tint); opacity: 0.7; }
	.ol { fill: var(--danger); }
	.base { stroke: var(--border); stroke-dasharray: 3 5; }
	.axis { stroke: var(--border); }
	.area { fill: var(--primary-tint); opacity: 0.8; }
	.ln { fill: none; stroke: var(--primary); stroke-width: 2.5; stroke-linejoin: round; }
	.cur { fill: var(--primary); stroke: var(--tile); stroke-width: 2; }
	.reads { display: grid; gap: 10px; }
	.reads p { display: grid; gap: 2px; margin: 0; }
	.reads small { color: var(--muted); font-size: 0.8rem; }
	.reads strong { font-size: 1.5rem; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
	.reads .gap { color: var(--warning); font-weight: 700; }
	.reads .gap.ok { color: var(--success); }
	.lgd { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 22px; color: var(--muted); font-size: 0.85rem; }
	.lgd li { display: flex; align-items: center; gap: 8px; }
	.lg { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); }
	.lg.miss { background: none; border: 1.5px solid var(--warning); }
	.lg.pk2 { background: var(--text); }

	/* The chart is drawn at 600 units wide, so on a phone its labels need to be bigger to be readable. */
	@media (max-width: 759px) {
		.chart2 .al, .chart2 .ol { font-size: 20px; }
		.reads { grid-template-columns: repeat(2, 1fr); }
		.reads .gap { grid-column: 1 / -1; }
	}
	@media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }
</style>
