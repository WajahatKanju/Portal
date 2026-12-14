<script lang="ts">
	import { reveal } from '../ui/reveal';
	import SectionHead from './SectionHead.svelte';
	import LandingIcon from './LandingIcon.svelte';
	import { aiChat, aiPath, aiRules } from './data';
</script>

<section class="band" aria-labelledby="ai">
	<SectionHead id="ai" title="Just ask your shop" lead="Type a question in plain words and get an answer from your own numbers. No reports to build, no menus to hunt through." status="rolling" />
	<div class="wrap two">
		<div class="tile" use:reveal>
			<h3>Ask anything</h3>
			<div class="chat" aria-hidden="true">
				{#each aiChat as m, n (n)}<p class="msg {m[0]}" style="--n: {n}">{m[1]}</p>{/each}
			</div>
			<span class="note">Sample conversation for illustration</span>
		</div>
		<div class="tile" use:reveal style="--i: 1">
			<h3>Safe by design</h3>
			<p class="muted">The assistant lives only in the screen you are looking at. It is kept apart from your shop’s data.</p>
			<ul class="assure">
				{#each aiRules as r (r)}<li>{r}</li>{/each}
			</ul>
		</div>
	</div>
	<div class="wrap tile buyflow" use:reveal>
		<ol aria-label="How a question travels">
			{#each aiPath as p, n (p[0])}
				<li style="--n: {n}"><span class="chip"><LandingIcon name={p[1]} /></span>{p[0]}</li>
			{/each}
		</ol>
		<p class="callout">Your question goes through the gateway, which checks who you are before anything is read.</p>
	</div>
</section>

<style>
	.chat { display: grid; gap: 12px; }
	.msg { margin: 0; max-width: 88%; padding: 12px 16px; border-radius: 18px; line-height: 1.45; animation: msgin 14s ease-in-out infinite both; animation-delay: calc(var(--n) * 1.6s); }
	.msg.me { justify-self: end; background: var(--primary); color: var(--on-primary); border-bottom-right-radius: 6px; }
	.msg.bot { background: var(--alt); border-bottom-left-radius: 6px; }
	@keyframes msgin { 0% { opacity: 0; translate: 0 10px; } 5%, 86% { opacity: 1; translate: 0 0; } 94%, 100% { opacity: 0; } }
	.assure { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.assure li { display: flex; gap: 10px; line-height: 1.45; }
	.assure li::before { content: '✓'; color: var(--success); font-weight: 800; }
	@media (max-width: 559px) { .msg { max-width: 94%; } }
	@media (prefers-reduced-motion: reduce) { .msg { animation: none; } }
</style>
