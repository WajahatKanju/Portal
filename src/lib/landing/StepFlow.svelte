<script lang="ts">
	import StoryIcon from './StoryIcon.svelte';

	let { steps, note }: { steps: { icon: string; title: string; text: string }[]; note: string } = $props();
</script>

<div class="flow">
	<ol style="--count: {steps.length}">
		{#each steps as step, n (step.title)}
			<li style="--n: {n}">
				<span class="dot"><StoryIcon name={step.icon} /><b>{n + 1}</b></span>
				<strong>{step.title}</strong>
				<span class="text">{step.text}</span>
			</li>
		{/each}
	</ol>
	<p>{note}</p>
</div>

<style>
	.flow { width: min(1080px, 100%); display: grid; gap: 24px; padding: clamp(22px, 3vw, 36px); border-radius: 28px; background: var(--tile); }
	ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 20px; }
	li { position: relative; display: grid; justify-items: center; align-content: start; gap: 8px; text-align: center; }
	.dot { position: relative; z-index: 1; display: grid; place-items: center; width: 68px; height: 68px; border-radius: 50%; border: 2px solid var(--border-gold); background: var(--tile); color: var(--primary); animation: turn 7.5s ease-in-out infinite; animation-delay: calc(var(--n) * 1.5s); }
	b { position: absolute; top: -4px; right: -4px; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-size: 0.8rem; }
	.text { color: var(--muted); font-size: 0.92rem; line-height: 1.4; max-width: 24ch; }
	p { margin: 0; text-align: center; font-weight: 700; color: var(--success); }
	@media (min-width: 760px) {
		ol { grid-template-columns: repeat(var(--count), 1fr); }
		li:not(:last-child)::after { content: ''; position: absolute; top: 33px; left: calc(50% + 42px); width: calc(100% - 64px); border-top: 2px dashed var(--border-gold); opacity: 0.6; }
	}
	@keyframes turn { 6%, 18% { background: var(--primary); color: var(--on-primary); scale: 1.1; } 28% { scale: 1; } }
	@media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
</style>
