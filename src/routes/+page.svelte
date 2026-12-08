<script lang="ts">
	import { goto } from '$app/navigation';
</script>

<section class="hero">
	<div class="hero-content">
		<h1 class="hero-title">Get your shop online in minutes.</h1>
		<p class="hero-subtitle">
			Connect your POS to a storefront. Choose your domain, customize your
			catalog, and start selling online — no code required.
		</p>
		<div class="hero-actions">
			<a href="/create-storefront" class="btn-primary">Create Storefront</a>
			<a href="/dashboard" class="btn-secondary">Already have a shop?</a>
		</div>
		<div class="hero-status">
			<span class="status-dot"></span>
			<span class="status-text">Sync server connected</span>
		</div>
	</div>
</section>

<style>
	.hero {
		min-height: 60vh;
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
		color: #f8fafc;
		padding: 3rem 1rem;
	}

	.hero-content {
		max-width: 700px;
		text-align: center;
	}

	.hero-title {
		font-size: clamp(2rem, 5vw, 3.5rem);
		font-weight: 800;
		line-height: 1.1;
		margin: 0 0 1rem;
		letter-spacing: -0.03em;
	}

	.hero-subtitle {
		font-size: 1.125rem;
		color: #cbd5e1;
		line-height: 1.6;
		margin: 0 0 2rem;
	}

	.hero-actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
		margin-bottom: 2.5rem;
		flex-wrap: wrap;
	}

	.btn-primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 0.875rem 1.75rem;
		background: #22d3ee;
		color: #0f172a;
		border: none;
		border-radius: 0.5rem;
		font-weight: 700;
		font-size: 1rem;
		cursor: pointer;
		text-decoration: none;
		transition: all 0.2s;
	}

	.btn-primary:hover {
		background: #67e8f9;
		transform: translateY(-1px);
	}

	.btn-secondary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 0.875rem 1.75rem;
		background: transparent;
		color: #cbd5e1;
		border: 1px solid #475569;
		border-radius: 0.5rem;
		font-weight: 600;
		font-size: 1rem;
		cursor: pointer;
		text-decoration: none;
		transition: all 0.2s;
	}

	.btn-secondary:hover {
		color: #f8fafc;
		border-color: #94a3b8;
		background: rgba(255, 255, 255, 0.05);
	}

	.hero-status {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: #94a3b8;
	}

	.status-dot {
		width: 0.625rem;
		height: 0.625rem;
		background: #22c55e;
		border-radius: 50%;
		box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2);
		animation: pulse 2s infinite;
	}

	.status-text {
		font-weight: 500;
	}

	@keyframes pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.5;
		}
	}

	@media (max-width: 640px) {
		.hero-actions {
			flex-direction: column;
		}
		.btn-primary,
		.btn-secondary {
			width: 100%;
		}
	}
</style>
