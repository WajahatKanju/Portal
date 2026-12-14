<script lang="ts">
	import { reveal } from '../ui/reveal';
	import SectionHead from './SectionHead.svelte';
	import LandingIcon from './LandingIcon.svelte';
	import TrialShow from './TrialShow.svelte';
	import ProofWall from './ProofWall.svelte';
	import TrustEngine from './TrustEngine.svelte';
	import { drills } from './data';
</script>

<section class="band" aria-labelledby="trials">
	<SectionHead id="trials" title="We attack it before your customers can" lead="Double taps, power cuts, everyone at once. Here is what happens, and the latest results." />
	<TrialShow />
	<ProofWall />
</section>

<section class="band alt" aria-labelledby="proof">
	<SectionHead id="proof" title="Built to be trusted with your money" lead="We don’t just build features. We try to break them first, thousands of times, so your shop never has to find the problems for us." />
	<div class="wrap proof">
		<TrustEngine />
		<div class="tile plug" use:reveal>
			<h3>We pull the plug in the middle of a sale</h3>
			<p class="muted">On purpose. The sale must pick up exactly where it stopped: nothing lost, nothing charged twice.</p>
			<div class="pbar" aria-hidden="true"><b class="fill"></b><span class="bolt">⚡</span></div>
			<ol class="pstages" aria-hidden="true"><li>Item added</li><li>Payment taken</li><li>Stock counted</li><li>Receipt saved</li></ol>
			<p class="pmsg" aria-hidden="true"><span class="a">Power cut…</span><span class="b">✓ Picked up exactly where it stopped</span></p>
		</div>
		<ul class="drills">
			{#each drills as d (d[0])}
				<li use:reveal><LandingIcon name={d[2]} /><strong>{d[0]}</strong><span class="muted">{d[1]}</span></li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.proof { gap: 20px; }
	.pbar { position: relative; height: 14px; margin-block: 18px 6px; border-radius: 999px; background: var(--alt); }
	.pbar .fill { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--primary); animation: pfill 9s ease-in-out infinite; }
	.pbar .bolt { position: absolute; top: 50%; left: 55%; translate: -50% -50%; font-size: 1.6rem; opacity: 0; animation: pbolt 9s infinite; }
	@keyframes pfill { 0% { width: 0; } 30%, 50% { width: 55%; } 85%, 96% { width: 100%; } 100% { width: 0; } }
	@keyframes pbolt { 0%, 31% { opacity: 0; } 33% { opacity: 1; } 36% { opacity: 0.2; } 39%, 48% { opacity: 1; } 52%, 100% { opacity: 0; } }
	.pstages { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; font-size: 0.8rem; font-weight: 600; color: var(--muted); text-align: center; }
	.pmsg { position: relative; height: 3em; margin: 0; font-weight: 700; }
	.pmsg span { position: absolute; left: 0; opacity: 0; }
	.pmsg .a { color: var(--danger); animation: pa 9s infinite; }
	.pmsg .b { color: var(--success); animation: pb 9s infinite; }
	@keyframes pa { 0%, 32% { opacity: 0; } 34%, 50% { opacity: 1; } 54%, 100% { opacity: 0; } }
	@keyframes pb { 0%, 84% { opacity: 0; } 88%, 96% { opacity: 1; } 99%, 100% { opacity: 0; } }
	.drills { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
	.drills li { display: grid; gap: 6px; align-content: start; padding: 22px; border-radius: 20px; background: var(--tile); }
	.drills span { font-size: 0.9rem; line-height: 1.4; }
	@media (max-width: 559px) { .pstages { grid-template-columns: repeat(2, 1fr); } }
	@media (prefers-reduced-motion: reduce) {
		.pbar .fill { animation: none; width: 100%; }
		.pbar .bolt, .pmsg .a { display: none; }
		.pmsg .b { animation: none; opacity: 1; }
	}
</style>
