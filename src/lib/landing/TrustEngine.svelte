<script lang="ts">
	import { onMount } from 'svelte';
	import results from './proof-results.json';

	const TESTS = results.passed;
	const PER_DOT = 100;
	const dots = Array.from({ length: Math.floor(TESTS / PER_DOT) }, (_, i) => i);
	const checks = [
		['The power goes out mid-sale', 'The shop picks up where it stopped.'],
		['Someone taps “Pay” twice', 'The customer is not charged twice.'],
		['Many cashiers work at once', 'Sales do not get mixed up.'],
		['The internet disappears', 'Selling carries on at the counter.'],
		['Someone types nonsense', 'It is turned away politely.']
	];

	let box: HTMLElement;
	let p = $state(1); // finished picture by default (no JS, reduced motion)
	const done = $derived(Math.round(p * dots.length));

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		let raf = 0;
		const calc = () => {
			raf = 0;
			const top = box.getBoundingClientRect().top;
			p = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * 0.75)));
		};
		const kick = () => (raf ||= requestAnimationFrame(calc));
		addEventListener('scroll', kick, { passive: true });
		addEventListener('resize', kick);
		calc();
		return () => {
			removeEventListener('scroll', kick);
			removeEventListener('resize', kick);
			cancelAnimationFrame(raf);
		};
	});
</script>

<div class="trust" bind:this={box}>
	<p class="big">
		<strong aria-hidden="true">{(done * PER_DOT).toLocaleString('en-US')}+</strong>
		<span class="sr-only">More than {(dots.length * PER_DOT).toLocaleString('en-US')}</span>
		<span>automatic checks on our software</span>
	</p>
	<div class="dots" aria-hidden="true">
		{#each dots as i (i)}<i class:on={i < done}></i>{/each}
	</div>
	<p class="key">Each dot is 100 checks.</p>
	<ol>
		{#each checks as [what, then], n (what)}
			<li class:on={p >= (n + 1) / (checks.length + 1)}>
				<b aria-hidden="true">✓</b>
				<span><strong>{what}</strong><small>{then}</small></span>
			</li>
		{/each}
	</ol>
</div>

<style>
	.trust { display: grid; gap: 18px; padding: clamp(24px, 4vw, 48px); border-radius: 28px; background: var(--tile); text-align: center; }
	.big { display: grid; margin: 0; font-weight: 700; font-size: 1.15rem; }
	.big strong { font-size: clamp(3.5rem, 11vw, 7.5rem); line-height: 1; letter-spacing: -0.045em; color: var(--primary); font-variant-numeric: tabular-nums; }
	.dots { display: grid; grid-template-columns: repeat(auto-fill, minmax(10px, 1fr)); gap: 6px; }
	.dots i { aspect-ratio: 1; border-radius: 50%; background: var(--alt); transition: background 0.3s, scale 0.3s; scale: 0.7; }
	.dots i.on { background: var(--primary); scale: 1; }
	.key { margin: 0; color: var(--muted); font-size: 0.85rem; }
	ol { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 10px; text-align: left; }
	li { display: flex; align-items: center; gap: 14px; padding: 14px 18px; border-radius: 16px; background: var(--alt); }
	li b { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--border); color: transparent; transition: 0.3s; }
	li.on b { background: var(--success); border-color: var(--success); color: var(--tile); }
	li span { display: grid; }
	li small { color: var(--muted); font-size: 0.9rem; }
</style>
