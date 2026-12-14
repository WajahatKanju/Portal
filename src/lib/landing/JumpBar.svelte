<script lang="ts">
	import { onMount } from 'svelte';

	/** The sections people jump to. Each id is a section heading on the page. */
	const items: [string, string][] = [
		['hub', 'How it works'],
		['offline', 'Offline'],
		['stock', 'Stock'],
		['money', 'Money'],
		['store', 'Online shop'],
		['capp', 'Customer app'],
		['safe', 'Safety'],
		['ai', 'Ask your shop'],
		['faq', 'Questions']
	];

	let active = $state('');
	let shown = $state(false);
	let bar: HTMLElement | undefined = $state();
	let raf = 0;

	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	function update() {
		raf = 0;
		shown = scrollY > innerHeight * 0.6;
		let now = '';
		for (const [id] of items) {
			const el = document.getElementById(id);
			if (el && el.getBoundingClientRect().top <= innerHeight * 0.4) now = id;
		}
		if (now !== active) {
			active = now;
			const chip = bar?.querySelector<HTMLElement>(`[data-id="${now}"]`);
			if (bar && chip) bar.scrollTo({ left: chip.offsetLeft - (bar.clientWidth - chip.clientWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
		}
	}
	const kick = () => { if (!raf) raf = requestAnimationFrame(update); };

	function go(e: MouseEvent, id: string) {
		const el = document.getElementById(id);
		if (!el) return;
		e.preventDefault();
		el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
		history.replaceState(null, '', `#${id}`);
	}

	onMount(() => {
		update();
		addEventListener('scroll', kick, { passive: true });
		addEventListener('resize', kick);
		return () => { removeEventListener('scroll', kick); removeEventListener('resize', kick); cancelAnimationFrame(raf); };
	});
</script>

<nav class="jump" class:shown aria-label="Jump to a section">
	<div class="bar" bind:this={bar}>
		{#each items as [id, label] (id)}
			<a href="#{id}" data-id={id} class:on={active === id} aria-current={active === id ? 'true' : undefined} onclick={(e) => go(e, id)}>{label}</a>
		{/each}
	</div>
</nav>

<style>
	.jump {
		position: fixed; left: 50%; bottom: max(12px, env(safe-area-inset-bottom)); z-index: 30;
		width: min(640px, calc(100% - 24px));
		border: 1px solid var(--border-gold); border-radius: 999px;
		background: color-mix(in srgb, #14130f 88%, transparent); backdrop-filter: blur(14px); backface-visibility: hidden; /* flicker-fix */
		box-shadow: 0 12px 36px -12px rgb(0 0 0 / 0.6);
		opacity: 0; translate: -50% 140%; pointer-events: none;
		transition: opacity 0.3s var(--ease), translate 0.4s var(--ease);
	}
	.jump.shown { opacity: 1; translate: -50% 0; pointer-events: auto; }
	.bar {
		display: flex; gap: 4px; padding: 4px 18px; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain;
		mask-image: linear-gradient(90deg, transparent, #000 18px, #000 calc(100% - 18px), transparent);
	}
	.bar::-webkit-scrollbar { display: none; }
	a {
		flex: none; display: grid; place-items: center; min-height: 44px; padding: 0 16px; border-radius: 999px;
		color: #f4efe2; font-size: 0.9rem; font-weight: 700; text-decoration: none; white-space: nowrap;
		transition: background 0.25s var(--ease), color 0.25s var(--ease);
	}
	a:hover { background: color-mix(in srgb, var(--border-gold) 22%, transparent); }
	a:focus-visible { outline: 2px solid var(--border-gold); outline-offset: -2px; }
	a.on { background: var(--border-gold); color: #1a1714; }
	@media (prefers-reduced-motion: reduce) { .jump { transition: opacity 0.2s; } }
</style>
