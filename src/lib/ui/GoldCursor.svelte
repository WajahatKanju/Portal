<script lang="ts">
	import { onMount } from 'svelte';
	import { cursorModeFor, type CursorMode } from './cursor';

	// Replaces the system cursor for mouse users who have not asked for less motion.
	// Touch, stylus and reduced-motion users keep the system cursor untouched.
	const WANTED = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
	const HIDES_SYSTEM_CURSOR = 'gold-cursor-on';
	const RING_EASE = 0.2; // the only lagging part; the dot itself never lags

	let enabled = $state(false);
	let shown = $state(false);
	let pressed = $state(false);
	let mode = $state<CursorMode>('default');
	let textHeight = $state(22);

	let dot = $state<HTMLElement>();
	let ring = $state<HTMLElement>();

	onMount(() => {
		if (typeof matchMedia !== 'function' || !matchMedia(WANTED).matches) return;
		enabled = true;

		const root = document.documentElement;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, passive: true };

		let targetX = 0;
		let targetY = 0;
		let ringX = 0;
		let ringY = 0;
		let placed = false;
		let frame = 0;
		let lastTarget: Element | null = null;

		function refresh(target: Element | null) {
			lastTarget = target;
			mode = cursorModeFor(target);
			if (mode === 'text' && target) {
				const size = parseFloat(getComputedStyle(target).fontSize) || 16;
				textHeight = Math.round(Math.min(34, Math.max(16, size * 1.25)));
			}
		}

		// The ring catches up, then the loop stops. No work while the mouse is still.
		function tick() {
			ringX += (targetX - ringX) * RING_EASE;
			ringY += (targetY - ringY) * RING_EASE;
			if (ring) ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
			const settled = Math.abs(targetX - ringX) < 0.1 && Math.abs(targetY - ringY) < 0.1;
			frame = settled ? 0 : requestAnimationFrame(tick);
		}

		addEventListener(
			'pointermove',
			(event) => {
				if (event.pointerType !== 'mouse') return;
				targetX = event.clientX;
				targetY = event.clientY;
				if (!placed) {
					placed = true;
					ringX = targetX;
					ringY = targetY;
				}
				// The dot is placed right here, in the event, so it never trails your hand.
				if (dot) dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;

				const target = event.target as Element | null;
				if (target !== lastTarget) refresh(target);

				if (!shown) {
					shown = true;
					// Hide the system cursor only once ours is actually on screen.
					root.classList.add(HIDES_SYSTEM_CURSOR);
				}
				if (!frame) frame = requestAnimationFrame(tick);
			},
			options
		);

		// Page moved under a still mouse: re-read what is under the pointer.
		addEventListener(
			'scroll',
			() => {
				if (!placed) return;
				const hovered = document.elementFromPoint(targetX, targetY);
				if (hovered && hovered !== lastTarget) refresh(hovered);
			},
			options
		);

		addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') pressed = true; }, options);
		addEventListener('pointerup', () => (pressed = false), options);

		// Mouse left the window: show the system cursor again until it comes back.
		root.addEventListener(
			'mouseleave',
			() => {
				shown = false;
				pressed = false;
				placed = false;
				root.classList.remove(HIDES_SYSTEM_CURSOR);
			},
			options
		);

		return () => {
			listeners.abort();
			cancelAnimationFrame(frame);
			root.classList.remove(HIDES_SYSTEM_CURSOR);
		};
	});
</script>

{#if enabled}
	<div
		class="cursor"
		class:shown
		class:action={mode === 'action'}
		class:text={mode === 'text'}
		class:native={mode === 'native'}
		class:pressed
		style:--text-h="{textHeight}px"
		aria-hidden="true"
	>
		<div class="anchor" bind:this={ring}><i class="ring"></i></div>
		<div class="anchor" bind:this={dot}><i class="dot"></i></div>
	</div>
{/if}

<style>
	.cursor {
		position: fixed;
		inset: 0;
		z-index: 2147483646;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.2s ease;
	}
	.cursor.shown {
		opacity: 1;
	}
	/* Dropdowns, sliders and pickers get the real cursor back. */
	.cursor.native {
		opacity: 0;
	}

	/* Each anchor is moved to the pointer; the shape inside is centred on it. */
	.anchor {
		position: fixed;
		top: 0;
		left: 0;
		will-change: transform;
	}
	i {
		position: absolute;
		left: 0;
		top: 0;
		translate: -50% -50%;
		display: block;
		box-sizing: border-box;
		transition:
			width 0.22s cubic-bezier(0.22, 1, 0.36, 1),
			height 0.22s cubic-bezier(0.22, 1, 0.36, 1),
			border-radius 0.22s cubic-bezier(0.22, 1, 0.36, 1),
			opacity 0.18s ease,
			scale 0.15s ease-out,
			background 0.2s ease,
			border-color 0.2s ease;
	}

	/* The pointer itself: small, crisp, exact. */
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--primary-hover, var(--primary));
		box-shadow: 0 0 0 1px color-mix(in srgb, #000 35%, transparent);
	}

	/* One thin ring that trails behind. Quiet by default. */
	.ring {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		border: 1px solid color-mix(in srgb, var(--primary) 40%, transparent);
	}

	/* Over something clickable: the ring opens up and warms. */
	.action .ring {
		width: 46px;
		height: 46px;
		border-color: var(--primary);
		background: color-mix(in srgb, var(--primary) 9%, transparent);
	}
	.action .dot {
		width: 5px;
		height: 5px;
	}

	/* Over readable text: the dot becomes a caret, the ring steps aside. */
	.text .dot {
		width: 2px;
		height: var(--text-h);
		border-radius: 1px;
	}
	.text .ring {
		opacity: 0;
	}

	/* Press feedback: a small, quick squeeze. */
	.pressed .ring {
		scale: 0.82;
	}
	.pressed .dot {
		scale: 0.8;
	}

	:global(html.gold-cursor-on),
	:global(html.gold-cursor-on *) {
		cursor: none !important;
	}
	:global(html.gold-cursor-on :is(select, input[type='range'], input[type='file'], input[type='color'])) {
		cursor: auto !important;
	}
</style>
