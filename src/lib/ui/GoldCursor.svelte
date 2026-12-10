<script lang="ts">
	import { onMount } from 'svelte';
	import { actionElement, cursorModeFor, type CursorMode } from './cursor';

	// Mouse users who have not asked for less motion. Everyone else keeps the system cursor.
	const WANTED = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
	const HIDES_SYSTEM_CURSOR = 'gold-cursor-on';

	const IDLE = 36; // resting halo size
	const SNAP_MAX_W = 360; // bigger things (cards) get a round halo instead of snapping
	const SNAP_MAX_H = 120;

	// Awake core vs. lazy outer halo & circular light field
	const CORE_EASE = 0.44; // snappy, alert inner core
	const HALO_EASE = 0.085; // lazier outer ring
	const LIGHT_EASE = 0.11; // soft circular light field lag
	const PULL = 0.18; // magnetic pull toward snapped actions
	const REST_DELAY_MS = 1100; // time before entering awake-idle presence

	type Ripple = { id: number; x: number; y: number };
	type Spark = { id: number; x: number; y: number; dx: number; dy: number };

	let enabled = $state(false);
	let shown = $state(false);
	let resting = $state(false);
	let mode = $state<CursorMode>('default');

	let light = $state<HTMLElement>();
	let halo = $state<HTMLElement>();
	let core = $state<HTMLElement>();
	let ripples = $state<Ripple[]>([]);
	let sparks = $state<Spark[]>([]);

	onMount(() => {
		if (typeof matchMedia !== 'function' || !matchMedia(WANTED).matches) return;
		enabled = true;

		const root = document.documentElement;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, passive: true };
		let nextId = 0;

		let px = Math.min(window.innerWidth * 0.5, 420);
		let py = Math.min(window.innerHeight * 0.42, 260);
		let hasMoved = false;

		let prevX = px;
		let prevY = py;
		let vx = 0;
		let vy = 0;

		let down = false;
		let first = true;
		let frame = 0;
		let restTimer = 0;
		let lastTarget: Element | null = null;
		let snapped: Element | null = null;
		let snapRadius = 8;
		let textHeight = 24;

		// Awake core state
		const pointer = { x: px, y: py };

		// Circular light field state
		const aura = { x: px, y: py };

		// Lazy halo + morph goal state
		const cur = { x: px, y: py, w: IDLE, h: IDLE, r: IDLE / 2 };
		const goal = { x: px, y: py, w: IDLE, h: IDLE, r: IDLE / 2 };

		function refreshTargetState(target: Element | null) {
			mode = cursorModeFor(target);
			snapped = mode === 'action' ? actionElement(target) : null;
			if (snapped) {
				snapRadius = parseFloat(getComputedStyle(snapped).borderTopLeftRadius) || 0;
			}
			if (mode === 'text' && target) {
				const size = parseFloat(getComputedStyle(target).fontSize) || 16;
				textHeight = Math.min(36, Math.max(16, size * 1.3));
			}
		}

		function bumpActivity() {
			resting = false;
			clearTimeout(restTimer);
			restTimer = window.setTimeout(() => {
				if (mode === 'default') resting = true;
			}, REST_DELAY_MS);
		}

		function aim() {
			goal.x = px;
			goal.y = py;
			goal.w = IDLE;
			goal.h = IDLE;
			goal.r = IDLE / 2;

			if (mode === 'text') {
				goal.w = 3;
				goal.h = textHeight;
				goal.r = 1.5;
			} else if (mode === 'action' && snapped) {
				const b = snapped.getBoundingClientRect();
				if (b.bottom < 0 || b.top > window.innerHeight || b.right < 0 || b.left > window.innerWidth) {
					snapped = null;
					goal.w = goal.h = 46;
					goal.r = 23;
				} else if (b.width <= SNAP_MAX_W && b.height <= SNAP_MAX_H) {
					const cx = b.left + b.width / 2;
					const cy = b.top + b.height / 2;
					goal.x = cx + (px - cx) * PULL;
					goal.y = cy + (py - cy) * PULL;
					goal.w = b.width + 14;
					goal.h = b.height + 14;
					goal.r = Math.min(snapRadius + 7, goal.h / 2);
				} else {
					goal.w = goal.h = 56;
					goal.r = 28;
				}
			}
		}

		function tick(now: number) {
			aim();

			// Pointer velocity
			const rawVx = px - prevX;
			const rawVy = py - prevY;
			prevX = px;
			prevY = py;
			vx += (rawVx - vx) * 0.28;
			vy += (rawVy - vy) * 0.28;

			if (first) {
				pointer.x = px;
				pointer.y = py;
				aura.x = px;
				aura.y = py;
				Object.assign(cur, goal);
				first = false;
			} else {
				// Core is alert and quick
				pointer.x += (px - pointer.x) * CORE_EASE;
				pointer.y += (py - pointer.y) * CORE_EASE;

				// Circular light field follows smoothly with slight lag
				aura.x += (px - aura.x) * LIGHT_EASE;
				aura.y += (py - aura.y) * LIGHT_EASE;

				// Lazy halo lags behind for an organic, unhurried feel
				cur.x += (goal.x - cur.x) * HALO_EASE;
				cur.y += (goal.y - cur.y) * HALO_EASE;
				cur.w += (goal.w - cur.w) * (HALO_EASE * 1.35);
				cur.h += (goal.h - cur.h) * (HALO_EASE * 1.35);
				cur.r += (goal.r - cur.r) * (HALO_EASE * 1.35);
			}

			const speed = Math.hypot(vx, vy);
			const stretch = mode === 'default' ? Math.min(0.24, speed * 0.008) : 0;
			const scaleX = (1 + stretch) * (down ? 0.88 : 1);
			const scaleY = (1 - stretch * 0.6) * (down ? 0.88 : 1);

			// Subtle directional stretch angle for the lazy halo only; light stays circular
			const lagX = pointer.x - cur.x;
			const lagY = pointer.y - cur.y;
			const moveAngle = speed > 0.4 ? Math.atan2(vy, vx) : Math.atan2(lagY, lagX);

			if (light) {
				const breath = resting && mode === 'default' ? 1 + Math.sin(now * 0.004) * 0.14 : 1;
				const boost = mode === 'action' ? 1.25 : mode === 'text' ? 0.75 : 1;
				const lightScale = (down ? 1.18 : 1) * breath * boost;
				const lightOpacity =
					mode === 'action'
						? 0.95
						: mode === 'text'
							? 0.45
							: resting
								? 0.82 + Math.sin(now * 0.004) * 0.14
								: Math.min(0.95, 0.65 + speed * 0.01);

				light.style.opacity = `${lightOpacity}`;
				light.style.transform = `translate3d(${aura.x - 84}px, ${aura.y - 84}px, 0) scale(${lightScale})`;
			}

			if (halo) {
				halo.style.width = `${cur.w}px`;
				halo.style.height = `${cur.h}px`;
				halo.style.borderRadius = `${cur.r}px`;
				halo.style.transform =
					`translate3d(${cur.x - cur.w / 2}px, ${cur.y - cur.h / 2}px, 0) ` +
					`rotate(${mode === 'default' ? moveAngle : 0}rad) scale(${scaleX}, ${scaleY})`;
			}

			if (core) {
				const pulse = resting && mode === 'default' ? 1 + Math.sin(now * 0.0055) * 0.22 : 1;
				const coreScale = (down ? 0.72 : 1) * pulse;
				core.style.transform = `translate3d(${pointer.x - 4}px, ${pointer.y - 4}px, 0) scale(${coreScale})`;
			}

			frame = requestAnimationFrame(tick);
		}

		function spawnSparks(x: number, y: number) {
			const count = 8;
			const created: Spark[] = [];
			for (let i = 0; i < count; i++) {
				const theta = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
				const dist = 20 + Math.random() * 18;
				created.push({
					id: nextId++,
					x,
					y,
					dx: Math.cos(theta) * dist,
					dy: Math.sin(theta) * dist
				});
			}
			sparks = [...sparks, ...created];
		}

		// Start visibly awake so users immediately notice the cursor is active
		shown = true;
		resting = true;
		frame = requestAnimationFrame(tick);

		addEventListener('pointermove', (event) => {
			if (event.pointerType !== 'mouse') return;
			px = event.clientX;
			py = event.clientY;
			if (!hasMoved) {
				hasMoved = true;
				prevX = px;
				prevY = py;
				first = true;
			}

			const target = event.target as Element | null;
			if (target !== lastTarget) {
				lastTarget = target;
				refreshTargetState(target);
			}

			shown = true;
			bumpActivity();
			root.classList.add(HIDES_SYSTEM_CURSOR);
			if (!frame) frame = requestAnimationFrame(tick);
		}, options);

		addEventListener('scroll', () => {
			if (!hasMoved) return;
			const hovered = document.elementFromPoint(px, py);
			if (hovered && hovered !== lastTarget) {
				lastTarget = hovered;
				refreshTargetState(hovered);
			}
		}, options);

		addEventListener('pointerdown', (event) => {
			if (event.pointerType !== 'mouse') return;
			down = true;
			bumpActivity();
			ripples = [...ripples, { id: nextId++, x: event.clientX, y: event.clientY }];
			spawnSparks(event.clientX, event.clientY);
		}, options);

		addEventListener('pointerup', () => {
			down = false;
		}, options);

		root.addEventListener('mouseleave', () => {
			shown = false;
			resting = false;
			clearTimeout(restTimer);
			cancelAnimationFrame(frame);
			frame = 0;
			first = true;
		}, options);

		return () => {
			clearTimeout(restTimer);
			listeners.abort();
			cancelAnimationFrame(frame);
			root.classList.remove(HIDES_SYSTEM_CURSOR);
		};
	});
</script>

{#if enabled}
	<div
		class="gold-cursor"
		class:shown
		class:resting
		class:hide={mode === 'native'}
		aria-hidden="true"
	>
		<!-- Even circular radial light pool -->
		<i class="light" bind:this={light}></i>

		<!-- Lazy outer halo / light ring -->
		<i
			class="halo"
			class:action={mode === 'action'}
			class:text={mode === 'text'}
			class:awake-idle={resting && mode === 'default'}
			bind:this={halo}
		></i>

		<!-- Sharp, awake gold core light -->
		<i
			class="core"
			class:gone={mode !== 'default'}
			class:awake-pulse={resting && mode === 'default'}
			bind:this={core}
		></i>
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

{#each sparks as spark (spark.id)}
	<i
		class="spark"
		aria-hidden="true"
		style:--dx="{spark.dx}px"
		style:--dy="{spark.dy}px"
		style:translate="{spark.x}px {spark.y}px"
		onanimationend={() => (sparks = sparks.filter((other) => other.id !== spark.id))}
	></i>
{/each}

<style>
	.gold-cursor {
		position: fixed;
		inset: 0;
		z-index: 2147483646;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.25s ease;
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

	/* Circular radial light pool radiating evenly in all directions */
	.light {
		width: 168px;
		height: 168px;
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--primary) 22%, transparent) 0%,
			color-mix(in srgb, var(--primary) 9%, transparent) 42%,
			color-mix(in srgb, var(--primary) 2.5%, transparent) 68%,
			transparent 100%
		);
		filter: blur(6px);
		mix-blend-mode: screen;
		transition: opacity 0.25s ease;
	}

	/* Awake, crisp gold core */
	.core {
		width: 8px;
		height: 8px;
		background: var(--primary-hover, var(--primary));
		box-shadow:
			0 0 8px var(--primary),
			0 0 20px color-mix(in srgb, var(--primary) 75%, transparent);
		transition: opacity 0.18s ease;
	}
	.core.gone {
		opacity: 0;
	}
	.core.awake-pulse {
		box-shadow:
			0 0 12px var(--primary-hover, var(--primary)),
			0 0 28px color-mix(in srgb, var(--primary) 90%, transparent);
	}

	/* Lazy outer ring + soft light aura */
	.halo {
		box-sizing: border-box;
		width: 36px;
		height: 36px;
		border: 1.5px solid color-mix(in srgb, var(--primary) 72%, transparent);
		background: radial-gradient(
			circle,
			color-mix(in srgb, var(--primary) 13%, transparent) 0%,
			color-mix(in srgb, var(--primary) 4%, transparent) 65%,
			transparent 100%
		);
		box-shadow:
			0 0 20px -4px color-mix(in srgb, var(--primary) 35%, transparent),
			inset 0 0 12px -4px color-mix(in srgb, var(--primary) 25%, transparent);
		opacity: 0.72;
		transition: opacity 0.2s ease, background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
	}

	/* When still, the lazy halo gently breathes so it feels awake and present */
	.halo.awake-idle {
		animation: halo-awake 2.4s ease-in-out infinite;
	}

	/* Snapped interactive elements */
	.halo.action {
		opacity: 1;
		border-color: var(--primary-hover, var(--primary));
		background: color-mix(in srgb, var(--primary) 12%, transparent);
		box-shadow:
			0 0 26px -4px color-mix(in srgb, var(--primary) 55%, transparent),
			inset 0 0 14px -6px color-mix(in srgb, var(--primary) 35%, transparent);
	}

	/* Text caret mode */
	.halo.text {
		border-width: 0;
		opacity: 1;
		background: var(--primary);
		box-shadow: 0 0 14px color-mix(in srgb, var(--primary) 65%, transparent);
		animation: caret 1.1s ease-in-out infinite;
	}

	@keyframes halo-awake {
		0%, 100% {
			opacity: 0.55;
			box-shadow:
				0 0 14px -4px color-mix(in srgb, var(--primary) 25%, transparent),
				inset 0 0 8px -4px color-mix(in srgb, var(--primary) 15%, transparent);
		}
		50% {
			opacity: 0.95;
			box-shadow:
				0 0 28px 0px color-mix(in srgb, var(--primary) 48%, transparent),
				inset 0 0 16px -2px color-mix(in srgb, var(--primary) 35%, transparent);
		}
	}

	@keyframes caret {
		50% {
			opacity: 0.35;
		}
	}

	.ripple {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 2147483646;
		width: 34px;
		height: 34px;
		margin: -17px 0 0 -17px;
		border: 1.5px solid var(--primary);
		box-shadow: 0 0 14px color-mix(in srgb, var(--primary) 35%, transparent);
		animation: ripple 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards;
	}
	@keyframes ripple {
		from {
			scale: 0.55;
			opacity: 0.85;
		}
		to {
			scale: 2.6;
			opacity: 0;
		}
	}

	.spark {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 2147483646;
		width: 4px;
		height: 4px;
		margin: -2px 0 0 -2px;
		background: var(--primary-hover, var(--primary));
		box-shadow: 0 0 8px var(--primary);
		animation: spark-burst 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
	}
	@keyframes spark-burst {
		0% {
			transform: translate3d(0, 0, 0) scale(1);
			opacity: 0.95;
		}
		100% {
			transform: translate3d(var(--dx), var(--dy), 0) scale(0);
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
