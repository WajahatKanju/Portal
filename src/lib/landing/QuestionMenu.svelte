<script lang="ts">
	import { questions } from './story';
</script>

<nav aria-label="Jump to what you need">
	{#each questions as q (q.href)}
		<a href={q.href}><strong>{q.ask}</strong><span>{q.answer} →</span></a>
	{/each}
</nav>

<style>
	:global(.land h2[id]) { scroll-margin-top: 140px; }
	nav { width: min(1080px, 100%); display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
	a { display: grid; gap: 6px; padding: 22px 24px; border-radius: 22px; background: var(--tile); border: 1px solid var(--border-subtle); color: var(--text); text-decoration: none; transition: translate 0.25s, border-color 0.25s; }
	a:hover, a:focus-visible { translate: 0 -3px; border-color: var(--border-gold); }
	strong { font-size: 1.2rem; }
	span { color: var(--muted); font-size: 0.92rem; }
</style>
