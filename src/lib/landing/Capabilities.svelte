<script lang="ts">
	import StatusPill from '../ui/StatusPill.svelte';
	import { reveal } from '../ui/reveal';
	import LandingIcon from './LandingIcon.svelte';
	import { areas, layers, tally, totalCaps, stText, stTone } from './data';

	let area = $state('sell');
	const current = $derived(areas.find((a) => a.id === area) ?? areas[0]);

	/** Arrow keys move between tabs, like a real tab list. */
	function arrows(e: KeyboardEvent, i: number) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		e.preventDefault();
		const next = (i + d + areas.length) % areas.length;
		area = areas[next].id;
		const tabs = (e.currentTarget as HTMLElement).parentElement?.children;
		(tabs?.[next] as HTMLElement | undefined)?.focus();
	}
</script>

<div class="wrap layers" use:reveal>
	{#each layers as L, li (L.title)}
		<div class="layer">
			<div class="lh"><span class="num">{li + 1}</span><div><h3>{L.title}</h3><p class="muted">{L.blurb}</p></div></div>
			<ul class="chips">
				{#each L.items as it (it[0])}<li><LandingIcon name={it[1]} /><span>{it[0]}</span></li>{/each}
			</ul>
		</div>
		{#if li < layers.length - 1}<div class="drip" aria-hidden="true"></div>{/if}
	{/each}
</div>

<div class="wrap meter-wrap" use:reveal>
	<div class="meter" role="img" aria-label="{tally[0].n} tools ready now, {tally[1].n} rolling out, {tally[2].n} coming soon">
		{#each tally as t (t.k)}<i class={t.k} style="width: {(t.n / totalCaps) * 100}%"></i>{/each}
	</div>
	<ul class="legend">
		{#each tally as t (t.k)}<li><i class="dot {t.k}"></i><b>{t.n}</b>&nbsp;{stText[t.k]}</li>{/each}
	</ul>
</div>

<div class="wrap explorer" use:reveal>
	<div class="tabs" role="tablist" aria-label="Areas of your shop">
		{#each areas as a, i (a.id)}
			<button type="button" role="tab" id="tab-{a.id}" aria-selected={area === a.id} aria-controls="panel-{a.id}" tabindex={area === a.id ? 0 : -1} class:on={area === a.id} onclick={() => (area = a.id)} onkeydown={(e) => arrows(e, i)}>{a.label}</button>
		{/each}
	</div>
	<div class="panel" role="tabpanel" id="panel-{current.id}" aria-labelledby="tab-{current.id}">
		<p class="muted">{current.blurb}</p>
		<ul class="caps">
			{#each current.items as item, k (item.title)}
				<li style="--n: {k}">
					<LandingIcon name={item.icon} />
					<div><h4>{item.title}</h4><p class="muted">{item.text}</p></div>
					<StatusPill tone={stTone[item.s]}>{stText[item.s]}</StatusPill>
				</li>
			{/each}
		</ul>
	</div>
</div>

<style>
	.layers { gap: 0; justify-items: stretch; }
	.layer { display: grid; gap: 20px; padding: clamp(18px, 3vw, 32px); border-radius: 28px; background: var(--tile); }
	@media (min-width: 900px) { .layer { grid-template-columns: 280px minmax(0, 1fr); align-items: center; } }
	.lh { display: flex; gap: 16px; align-items: flex-start; }
	.num { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-weight: 800; }
	.chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
	.chips li { display: inline-flex; align-items: center; gap: 10px; padding: 10px 16px; border-radius: 999px; background: var(--alt); font-weight: 600; font-size: 0.92rem; }
	.chips :global(.icon) { width: 20px; height: 20px; flex: none; }
	@media (max-width: 480px) { .chips li { padding: 8px 12px; font-size: 0.85rem; gap: 8px; } }
	.drip { position: relative; justify-self: center; width: 1px; height: 44px; background: var(--border-gold); opacity: 0.6; }
	.drip::after { content: ''; position: absolute; left: -3px; top: 0; width: 7px; height: 7px; border-radius: 50%; background: var(--primary); animation: fall 2.4s ease-in infinite; }
	@keyframes fall { from { top: 0; opacity: 0; } 20% { opacity: 1; } to { top: 100%; opacity: 0; } }

	.meter-wrap { gap: 14px; }
	.meter { display: flex; height: 18px; border-radius: 999px; overflow: hidden; background: var(--alt); }
	.meter i { display: block; height: 100%; animation: fill 1s var(--ease) backwards; }
	.meter .now, .legend .now { background: var(--success); }
	.meter .rolling, .legend .rolling { background: var(--warning); }
	.meter .soon, .legend .soon { background: var(--border); }
	.legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 24px; color: var(--muted); font-size: 0.9rem; }
	.legend li { display: flex; align-items: center; }
	.legend .dot { display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 50%; }

	.explorer { gap: 20px; }
	.tabs { justify-self: center; display: flex; gap: 6px; max-width: 100%; overflow-x: auto; padding: 4px; border-radius: 999px; background: var(--alt); scrollbar-width: none; scroll-snap-type: x proximity; }
	.tabs::-webkit-scrollbar { display: none; }
	.tabs button { flex: none; scroll-snap-align: center; min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: transparent; color: var(--text); font: inherit; font-size: 0.92rem; font-weight: 700; cursor: pointer; transition: background 0.25s var(--ease), color 0.25s var(--ease); }
	.tabs button.on { background: var(--primary); color: var(--on-primary); }
	.panel { display: grid; gap: 16px; }
	.caps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 12px; }
	.caps li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 16px; padding: 20px 24px; border-radius: 20px; background: var(--tile); animation: fade-up 0.4s var(--ease) both; animation-delay: calc(var(--n, 0) * 60ms); }
	@media (max-width: 480px) {
		.caps li { grid-template-columns: auto 1fr; padding: 16px; gap: 12px 14px; }
		.caps li > :global(:last-child) { grid-column: 2; justify-self: start; }
	}
</style>
