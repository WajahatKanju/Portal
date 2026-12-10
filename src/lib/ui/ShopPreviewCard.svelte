<script lang="ts">
	import { initials } from '../shop/domain';

	let {
		name,
		slug,
		custom = false,
		host = ''
	}: { name: string; slug: string; custom?: boolean; host?: string } = $props();

	const shown = $derived(name.trim());
	const mono = $derived(shown ? initials(shown) : '·');
	const address = $derived(custom ? host || 'www.myshop.com' : slug);
</script>

<figure class="card pv" aria-label="Storefront preview">
	<div class="pv-chrome" aria-hidden="true">
		<span class="pv-dots"><i></i><i></i><i></i></span>
		<span class="pv-url">
			<span class="pv-scheme">https://</span>
			{#key address}<span class="pv-host">{address}</span>{/key}
		</span>
	</div>

	<div class="pv-body">
		<div class="pv-hero" aria-hidden="true"><span class="pv-shine"></span></div>

		<div class="pv-id">
			{#key mono}<b class="monogram pv-mono">{mono}</b>{/key}
			<div class="pv-meta">
				<strong class:muted={!shown}>{shown || 'Your shop name'}</strong>
				<span class="badge ok"><i class="dot"></i>Live preview</span>
			</div>
		</div>

		<div class="pv-tiles" aria-hidden="true">
			{#each [0, 1, 2] as n (n)}<span style={`--n:${n}`}></span>{/each}
		</div>
	</div>

	<figcaption class="hint">
		{custom
			? 'Custom domain. DNS verification is a manual step after you create the shop.'
			: 'Subdomain. The final address is assigned when the shop is created.'}
	</figcaption>
</figure>

<style>
	.pv {
		margin: 0;
		display: grid;
		gap: 14px;
		overflow: hidden;
	}
	.pv-chrome {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.pv-dots {
		display: inline-flex;
		gap: 6px;
	}
	.pv-dots i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: color-mix(in srgb, currentColor 22%, transparent);
	}
	.pv-url {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		padding: 5px 12px;
		border-radius: 999px;
		background: color-mix(in srgb, currentColor 8%, transparent);
		font: 0.82rem ui-monospace, SFMono-Regular, Menlo, monospace;
		white-space: nowrap;
		overflow: hidden;
	}
	.pv-scheme {
		font-weight: 400;
	}
	.pv-host {
		overflow: hidden;
		text-overflow: ellipsis;
		animation: pv-in 0.3s ease-out;
	}
	.pv-body {
		display: grid;
		gap: 14px;
	}
	.pv-hero {
		position: relative;
		height: 112px;
		border-radius: 14px;
		overflow: hidden;
		background: linear-gradient(
			135deg,
			color-mix(in srgb, var(--primary, #c9a227) 55%, transparent),
			color-mix(in srgb, var(--success, #2fb36d) 22%, transparent)
		);
	}
	.pv-shine {
		position: absolute;
		inset: 0;
		background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.28) 50%, transparent 70%);
		transform: translateX(-100%);
		animation: pv-sweep 3.6s ease-in-out infinite;
	}
	.pv-id {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: -34px;
		padding: 0 6px;
		position: relative;
	}
	.pv-mono {
		animation: pv-pop 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.4);
		box-shadow: 0 0 0 4px var(--surface, Canvas);
	}
	.pv-meta {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	.pv-meta strong {
		overflow-wrap: anywhere;
	}
	.pv-tiles {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
	}
	.pv-tiles span {
		aspect-ratio: 1;
		border-radius: 12px;
		background: color-mix(in srgb, var(--primary, #c9a227) 14%, transparent);
		border: 1px solid color-mix(in srgb, currentColor 10%, transparent);
		animation: pv-float 4s ease-in-out infinite;
		animation-delay: calc(var(--n) * -0.9s);
	}
	figcaption {
		margin: 0;
	}

	@keyframes pv-in {
		from { opacity: 0; transform: translateY(4px); }
		to { opacity: 1; transform: none; }
	}
	@keyframes pv-pop {
		from { transform: scale(0.6); opacity: 0; }
		to { transform: scale(1); opacity: 1; }
	}
	@keyframes pv-float {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(-5px); }
	}
	@keyframes pv-sweep {
		0% { transform: translateX(-100%); }
		55%, 100% { transform: translateX(100%); }
	}
	@media (prefers-reduced-motion: reduce) {
		.pv *, .pv {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
