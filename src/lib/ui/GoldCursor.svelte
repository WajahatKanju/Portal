<script lang="ts">
	import { onMount } from 'svelte';
	import { actionElement, cursorModeFor, type CursorMode } from './cursor';

	// Mouse users who have not asked for less motion. Everyone else keeps the system cursor.
	const WANTED = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
	const HIDES_SYSTEM_CURSOR = 'gold-cursor-on';
	const IDLE = 34; // resting ring size
	const SNAP_MAX_W = 360; // bigger things (cards) get a round ring instead of a snap
	const SNAP_MAX_H = 120;
	const EASE = 0.22; // how quickly the ring catches up
	const PULL = 0.18; // how far a snapped ring leans toward the pointer

	let enabled = $state(false);
	let shown = $state(false);
	let mode = $state<CursorMode>('default');
	let ring = $state<HTMLElement>();
	let dot = $state<HTMLElement>();
	let ripples = $state<{ id: number; x: number; y: number }[]>([]);

	onMount(() => {
		if (typeof matchMedia !== 'function' || !matchMedia(WANTED).matches) return;
		enabled = true;

		const root = document.documentElement;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, passive: true };
		let nextRipple = 0;

		let px = 0;
		let py = 0;
		let down = false;
		let first = true;
		let frame = 0;
		let lastTarget: Element | null = null;
		let snapped: Element | null = null;
		let snapRadius = 8;
		let textHeight = 24;
		const cur = { x: 0, y: 0, w: IDLE, h: IDLE, r: IDLE / 2 };
		const goal = { ...cur };

		function aim() {
			goal.x = px;
			goal.y = py;
			goal.w = IDLE;
			goal.h = IDLE;
			goal.r = IDLE / 2;
			if (mode === 'text') {
				goal.w = 2;
				goal.h = textHeight;
				goal.r = 1;
			} else if (mode === 'action' && snapped) {
				const b = snapped.getBoundingClientRect();
				if (b.width <= SNAP_MAX_W && b.height <= SNAP_MAX_H) {
					const cx = b.left + b.width / 2;
					const cy = b.top + b.height / 2;
					goal.x = cx + (px - cx) * PULL;
					goal.y = cy + (py - cy) * PULL;
					goal.w = b.width + 12;
					goal.h = b.height + 12;
					goal.r = Math.min(snapRadius + 6, goal.h / 2);
				} else {
					goal.w = goal.h = 52;
					goal.r = 26;
				}
			}
		}

		function tick() {
			aim();
			if (first) {
				Object.assign(cur, goal);
				first = false;
			} else {
				for (const key of ['x', 'y', 'w', 'h', 'r'] as const) cur[key] += (goal[key] - cur[key]) * EASE;
			}
			if (ring) {
				ring.style.width = `${cur.w}px`;
				ring.style.height = `${cur.h}px`;
				ring.style.borderRadius = `${cur.r}px`;
				ring.style.transform = `translate3d(${cur.x - cur.w / 2}px, ${cur.y - cur.h / 2}px, 0) scale(${down ? 0.9 : 1})`;
			}
			if (dot) dot.style.transform = `translate3d(${px - 3}px, ${py - 3}px, 0)`;
			frame = requestAnimationFrame(tick);
		}

		addEventListener('pointermove', (event) => {
			if (event.pointerType !== 'mouse') return;
			px = event.clientX;
			py = event.clientY;
			const target = event.target as Element | null;
			if (target !== lastTarget) {
				lastTarget = target;
				mode = cursorModeFor(target);
				snapped = mode === 'action' ? actionElement(target) : null;
				if (snapped) snapRadius = parseFloat(getComputedStyle(snapped).borderTopLeftRadius) || 0;
				if (mode === 'text' && target) {
					const size = parseFloat(getComputedStyle(target).fontSize) || 16;
					textHeight = Math.min(36, Math.max(16, size * 1.3));
				}
			}
			shown = true;
			root.classList.add(HIDES_SYSTEM_CURSOR);
			if (!frame) frame = requestAnimationFrame(tick);
		}, options);
		addEventListener('pointerdown', (event) => {
			if (event.pointerType !== 'mouse') return;
			down = true;
			ripples.push({ id: nextRipple++, x: event.clientX, y: event.clientY });
		}, options);
		addEventListener('pointerup', () => (down = false), options);
		root.addEventListener('mouseleave', () => {
			shown = false;
			cancelAnimationFrame(frame);
			frame = 0;
			first = true;
		}, options);

		return () => {
			listeners.abort();
			cancelAnimationFrame(frame);
			root.classList.remove(HIDES_SYSTEM_CURSOR);
		};
	});
</script>

{#if enabled}
	<div class="gold-cursor" class:shown class:hide={mode === 'native'} aria-hidden="true">
		<i class="ring" class:action={mode === 'action'} class:text={mode === 'text'} bind:this={ring}></i>
		<i class="dot" class:gone={mode !== 'default'} bind:this={dot}></i>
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
	.gold-cursor {
		position: fixed;
		inset: 0;
		z-index: 2147483646;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s;
	}
	.gold-cursor.shown {
		opacity: 1;
	}
	.gold-cursor.hide {
		opacity: 0;
	}

	i {
		position: fixed;
		top: 0;
		left: 0;
		border-radius: 50%;
		pointer-events: none;
	}

	.dot {
		width: 6px;
		height: 6px;
		background: var(--primary);
		transition: opacity 0.2s;
	}
	.dot.gone {
		opacity: 0;
	}

	/* Position and size are driven every frame from the script; CSS handles only the look. */
	.ring {
		box-sizing: border-box;
		width: 34px;
		height: 34px;
		border: 1.5px solid var(--primary);
		opacity: 0.55;
		transition: opacity 0.2s, background 0.25s, border-color 0.25s, box-shadow 0.25s;
	}

	/* Links and buttons: the ring wraps the element as a soft gold outline. */
	.action {
		opacity: 1;
		border-color: var(--primary-hover);
		background: color-mix(in srgb, var(--primary) 10%, transparent);
		box-shadow: 0 0 22px -4px color-mix(in srgb, var(--primary) 50%, transparent);
	}

	/* Text and inputs: a slim gold bar that breathes. */
	.text {
		border-width: 0;
		opacity: 1;
		background: var(--primary);
		box-shadow: 0 0 10px color-mix(in srgb, var(--primary) 55%, transparent);
		animation: caret 1.2s ease-in-out infinite;
	}
	@keyframes caret {
		50% {
			opacity: 0.45;
		}
	}

	.ripple {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 2147483646;
		width: 32px;
		height: 32px;
		margin: -16px 0 0 -16px;
		border: 1.5px solid var(--primary);
		animation: ripple 0.5s ease-out forwards;
	}
	@keyframes ripple {
		from {
			scale: 0.6;
			opacity: 0.8;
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
	/* Dropdowns and sliders keep a real cursor. */
	:global(html.gold-cursor-on :is(select, input[type='range'], input[type='file'], input[type='color'])) {
		cursor: pointer !important;
	}
</style>
