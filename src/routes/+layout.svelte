<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href="/favicon.svg" />
	<title>Portal — Connect Your Shop</title>
</svelte:head>

<nav class="nav">
	<div class="nav-brand">Portal</div>
	<a href="/" class="nav-link">Create Storefront</a>
	<a href="/dashboard" class="nav-link">My Shops</a>
</nav>

<main class="main">
	{@render children()}
</main>

<style>
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 2rem;
		background: #0f172a;
		border-bottom: 1px solid #334155;
		position: sticky;
		top: 0;
		z-index: 100;
	}

	.nav-brand {
		color: #f8fafc;
		font-weight: 700;
		font-size: 1.25rem;
		letter-spacing: -0.025em;
	}

	.nav-link {
		color: #cbd5e1;
		text-decoration: none;
		font-size: 0.95rem;
		padding: 0.5rem 0;
		border-bottom: 2px solid transparent;
		transition: all 0.2s;
	}

	.nav-link:hover {
		color: #f8fafc;
		border-bottom-color: #22d3ee;
	}

	.main {
		min-height: 100vh;
		background: #f8fafc;
		padding: 2rem;
	}

	@media (max-width: 640px) {
		.nav {
			padding: 1rem;
		}
	}
</style>
