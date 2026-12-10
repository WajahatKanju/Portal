<script lang="ts">
	import { onMount } from 'svelte';
	import { cursorModeFor, type CursorMode } from './cursor';

	// Mouse users who have not asked for less motion. Everyone else keeps the system cursor.
	const WANTED = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
	const HIDES_SYSTEM_CURSOR = 'gold-cursor-on';

	let x = $state(0);
	let y = $state(0);
	let visible = $state(false);
	let pressed = $state(false);
	let mode = $state<CursorMode>('default');
	let ripples = $state<{ id: number; x: number; y: number }[]>([]);

	onMount(() => {
		if (typeof matchMedia !== 'function' || !matchMedia(WANTED).matches) return;

		const root = document.documentElement;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, passive: true };
		let nextRipple = 0;

		addEventListener('pointermove', (event) => {
			if (event.pointerType !== 'mouse') return;
			x = event.clientX;
			y = event.clientY;
			mode = cursorModeFor(event.target as Element | null);
			visible = true;
			root.classList.add(HIDES_SYSTEM_CURSOR);
		}, options);
		addEventListener('pointerdown', (event) => {
			if (event.pointerType !== 'mouse') return;
			pressed = true;
			ripples.push({ id: nextRipple++, x: event.clientX, y: event.clientY });
		}, options);
		addEventListener('pointerup', () => (pressed = false), options);
		root.addEventListener('mouseleave', () => (visible = false), options);

		return () => {
			listeners.abort();
			root.classList.remove(HIDES_SYSTEM_CURSOR);
		};
	});
</script>

{#if visible && mode !== 'native'}
	<div class="gold-cursor" aria-hidden="true">
		<i class="ring" class:action={mode === 'action'} class:pressed style:translate="{x}px {y}px"></i>
		<i class="dot" style:translate="{x}px {y}px"></i>
	</div>
{/if}

{#each ripples as ripple (ripple.id)}
	<i
		class="ripple"
		aria-hidden="true"
		style:translate="{ripple.x}px {ripple.y}px"
		onanimationend={() => (ripples = ripples.filter((other) => other.id !== ripple.id))}
	></i>
{/each}

<style>
	i {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 2147483646;
		border-radius: 50%;
		pointer-events: none;
	}

	.dot {
		width: 8px;
		height: 8px;
		margin: -4px 0 0 -4px;
		background: var(--primary);
	}

	/* The ring trails the dot slightly. */
	.ring {
		width: 32px;
		height: 32px;
		margin: -16px 0 0 -16px;
		border: 2px solid var(--primary);
		opacity: 0.7;
		transition: translate 0.12s ease-out, scale 0.18s, background 0.18s, opacity 0.18s;
	}

	.action {
		scale: 1.45;
		background: color-mix(in srgb, var(--primary) 18%, transparent);
		opacity: 1;
	}

	.pressed {
		scale: 0.85;
	}

	.ripple {
		width: 32px;
		height: 32px;
		margin: -16px 0 0 -16px;
		border: 2px solid var(--primary);
		animation: ripple 0.45s ease-out forwards;
	}

	@keyframes ripple {
		from {
			scale: 0.6;
			opacity: 0.9;
		}
		to {
			scale: 2.4;
			opacity: 0;
		}
	}

	:global(html.gold-cursor-on),
	:global(html.gold-cursor-on *) {
		cursor: none !important;
	}

	:global(html.gold-cursor-on :is(textarea, input:not([type='radio'], [type='checkbox'], [type='button'], [type='submit']))) {
		cursor: text !important;
	}

	:global(html.gold-cursor-on select) {
		cursor: pointer !important;
	}
</style>
