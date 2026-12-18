<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * Where the paid Android app lives on Google Play. Leave empty until it is published:
	 * the card then offers early access instead. Example:
	 *   'https://play.google.com/store/apps/details?id=com.hissab.pos'
	 */
	const ANDROID_PLAY_URL = '';
	const EARLY_ACCESS_URL = 'https://wajahatkanju.com/hissab/#android-test';

	/** Written by scripts/release-windows.sh to /downloads/pos/latest.json on every Windows release. */
	type Release = {
		version: string;
		released: string;
		files: { name: string; label: string; size: number; sha256: string; url: string }[];
	};

	let release = $state<Release | null>(null);
	let phase = $state<'loading' | 'ready' | 'none'>('loading');

	onMount(async () => {
		try {
			const response = await fetch('/downloads/pos/latest.json', { cache: 'no-store' });
			const data = await response.json();
			if (response.ok && Array.isArray(data?.files) && data.files.length) {
				release = data;
				phase = 'ready';
				return;
			}
		} catch {
			// Not published yet, or offline: show the friendly empty state below.
		}
		phase = 'none';
	});

	const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} MB`;
	const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
	const primary = $derived(release?.files.find((f) => f.name.endsWith('.exe')) ?? release?.files[0]);
	const others = $derived(release?.files.filter((f) => f !== primary) ?? []);
</script>

<svelte:head><title>Download POS · Portal</title></svelte:head>

<div class="dl">
	<header class="head enter">
		<h1>Download POS</h1>
		<p class="muted">The register, stock and khata for your shop. The PC version is completely free.</p>
	</header>

	<section class="card enter" style="--i: 1" aria-labelledby="win-title">
		<div class="row spread">
			<h2 id="win-title">Windows <span class="tag">Free</span></h2>
			{#if release}<span class="muted">Version {release.version} · {day(release.released)}</span>{/if}
		</div>

		{#if phase === 'loading'}
			<p class="muted" role="status">Checking for the latest version…</p>
		{:else if phase === 'none'}
			<p class="muted" role="status">The Windows download is being prepared. Please check back shortly.</p>
		{:else if primary}
			<div class="row">
				<a class="btn primary" href={primary.url} download>{primary.label} · {megabytes(primary.size)}</a>
				{#each others as file (file.name)}
					<a class="btn" href={file.url} download>{file.label} · {megabytes(file.size)}</a>
				{/each}
			</div>
			<p class="hint">
				The installer is the easiest way. The portable version needs no install — unzip it and run it, even from a USB stick.
			</p>
			<details>
				<summary>Check the download (SHA-256)</summary>
				<ul class="sums">
					{#each release?.files ?? [] as file (file.name)}
						<li><span>{file.name}</span> <code>{file.sha256}</code></li>
					{/each}
				</ul>
			</details>
		{/if}
	</section>

	<section class="card enter" style="--i: 2" aria-labelledby="and-title">
		<div class="row spread">
			<h2 id="and-title">Android <span class="tag paid">Paid</span></h2>
		</div>
		{#if ANDROID_PLAY_URL}
			<p class="muted">The Android app is sold on Google Play. Price and refunds are shown on the store page.</p>
			<div class="row"><a class="btn primary" href={ANDROID_PLAY_URL}>Get it on Google Play</a></div>
		{:else}
			<p class="muted">The Android app is a paid app on Google Play, currently in closed testing. Want to try it early?</p>
			<div class="row"><a class="btn primary" href={EARLY_ACCESS_URL}>Request early access</a></div>
		{/if}
	</section>

	<p class="hint enter" style="--i: 3">
		Questions? See <a href="https://wajahatkanju.com/hissab/support/">support</a> ·
		<a href="https://wajahatkanju.com/hissab/privacy/">privacy policy</a>.
	</p>
</div>

<style>
	.dl { display: grid; gap: 20px; width: min(100%, 720px); margin-inline: auto; padding: clamp(24px, 6vw, 64px) 16px; }
	.head { display: grid; gap: 8px; }
	h2 { font-size: 1.25rem; display: flex; align-items: center; gap: 10px; }
	.tag { font-size: 0.72rem; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: var(--success-tint); color: var(--success); letter-spacing: 0.02em; }
	.tag.paid { background: var(--primary-tint); color: var(--primary); }
	.sums { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 10px; font-size: 0.8rem; }
	.sums li { display: grid; gap: 2px; }
	.sums code { word-break: break-all; color: var(--muted); }
	details summary { cursor: pointer; font-weight: 600; font-size: 0.9rem; }
</style>
