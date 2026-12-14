<script lang="ts">
	import { loopWhileVisible, sliceAt } from './motion';
	import Scene from './Scene.svelte';
	import { changes } from './story';

	let index = $state(0);
	let chosen = $state(false); // a tap stops the slideshow
	let played = $state(0);
	const change = $derived(changes[index]);

	function play(progress: number) {
		if (chosen) return;
		const position = progress * changes.length;
		index = sliceAt(progress, changes.length);
		played = position - index;
	}
	function choose(n: number) {
		index = n;
		chosen = true;
	}
</script>

<div class="show" use:loopWhileVisible={{ seconds: changes.length * 6, onProgress: play }}>
	<div class="topics" role="group" aria-label="Pick a problem">
		{#each changes as c, n (c.topic)}
			<button type="button" aria-pressed={n === index} onclick={() => choose(n)}>
				{c.topic}
				<i style="width: {n === index ? (chosen ? 100 : played * 100) : 0}%"></i>
			</button>
		{/each}
	</div>
	{#key index}
		<div class="stage">
			<figure class="before">
				<small>Before</small>
				<Scene topic={index} good={false} />
				<figcaption>{change.before}</figcaption>
			</figure>
			<span class="arrow" aria-hidden="true">➜</span>
			<figure class="after">
				<small>With Portal</small>
				<Scene topic={index} good />
				<figcaption>{change.after}</figcaption>
			</figure>
		</div>
	{/key}
</div>

<style>
	.show { width: min(1080px, 100%); display: grid; gap: 18px; }
	.topics { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
	button { position: relative; overflow: hidden; min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--border); background: var(--tile); color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
	button[aria-pressed='true'] { border-color: var(--border-gold); }
	i { position: absolute; left: 0; bottom: 0; height: 4px; background: var(--primary); }
	.stage { display: grid; gap: 12px; align-items: center; justify-items: center; }
	figure { width: 100%; max-width: 480px; margin: 0; display: grid; gap: 10px; justify-items: center; align-content: start; padding: 20px; border-radius: 28px; animation: in 0.5s ease-out backwards; }
	.before { background: var(--danger-tint); color: var(--danger); }
	.after { background: var(--success-tint); color: var(--success); animation-delay: 0.35s; }
	small { font-weight: 800; font-size: 1rem; }
	figcaption { min-height: 2.8em; text-align: center; font-weight: 800; font-size: 1.15rem; line-height: 1.4; }
	.arrow { font-size: 2rem; color: var(--primary); rotate: 90deg; }
	@media (min-width: 760px) {
		.stage { grid-template-columns: 1fr auto 1fr; }
		.arrow { rotate: 0deg; }
	}
	@keyframes in { from { opacity: 0; translate: 0 14px; } }
	@media (prefers-reduced-motion: reduce) { figure { animation: none; } }
</style>
