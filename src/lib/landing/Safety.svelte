<script lang="ts">
	import StatusPill from '../ui/StatusPill.svelte';
	import { reveal } from '../ui/reveal';
	import SectionHead from './SectionHead.svelte';
	import Shield from './Shield.svelte';
	import { locks, stText, stTone } from './data';
</script>

<section class="band alt" aria-labelledby="safe">
	<SectionHead id="safe" title="Only you can open your shop" lead="Layers of protection keep strangers out. Your sales, your stock and your customers stay yours, and no other business can ever see them." status="now" />
	<Shield />
	<div class="wrap two">
		<div class="tile" use:reveal>
			<span class="muted">Enter the code from your phone</span>
			<div class="digits" aria-hidden="true">
				{#each [4, 8, 2, 9, 1, 6] as d, n (n)}<i style="--n: {n}">{d}</i>{/each}
			</div>
			<span class="good">✓ Welcome back</span>
		</div>
		<div class="tile" use:reveal style="--i: 1">
			<h3>Layers of protection</h3>
			<ol class="locks">
				{#each locks as l, n (l.title)}
					<li style="--n: {n}">
						<i>{n + 1}</i>
						<span><strong>{l.title}</strong><small>{l.text}</small></span>
						<StatusPill tone={stTone[l.s]}>{stText[l.s]}</StatusPill>
					</li>
				{/each}
			</ol>
		</div>
	</div>
</section>

<style>
	.digits { display: flex; gap: 8px; }
	.digits i { flex: 1; display: grid; place-items: center; height: 64px; border-radius: 14px; background: var(--alt); font-style: normal; font-size: 1.6rem; font-weight: 800; animation: pop 0.35s ease-out both; animation-delay: calc(0.3s + var(--n) * 0.25s); }
	@media (max-width: 420px) { .digits { gap: 5px; } .digits i { height: 52px; font-size: 1.3rem; border-radius: 10px; } }
	.locks { list-style: none; margin: 0; padding: 0; display: grid; }
	.locks li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--border-subtle); }
	.locks i { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--border); font-style: normal; font-weight: 800; font-size: 0.85rem; animation: lockon 9s ease-in-out infinite; animation-delay: calc(var(--n) * 1s); }
	.locks small { display: block; color: var(--muted); font-size: 0.85rem; }
	@media (max-width: 480px) {
		.locks li { grid-template-columns: auto 1fr; }
		.locks li > :global(:last-child) { grid-column: 2; justify-self: start; }
	}
	@keyframes lockon {
		0%, 4%, 22%, 100% { background: transparent; border-color: var(--border); color: var(--text); }
		8%, 16% { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
	}
	@media (prefers-reduced-motion: reduce) { .locks i { animation: none; } }
</style>
