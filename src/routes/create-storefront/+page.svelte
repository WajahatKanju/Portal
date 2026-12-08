<script lang="ts">
	import { syncClient, type CreateShopRequest } from '#lib/sync-client';
	import { goto } from '$app/navigation';

	let name = '';
	let domainType: 'subdomain' | 'custom' = 'subdomain';
	let customDomain = '';
	let loading = false;
	let error: string | null = null;
	let shopId: string | null = null;
	let storefrontUrl: string | null = null;

	const domainTypes: { id: 'subdomain' | 'custom'; label: string }[] = [
		{ id: 'subdomain', label: 'myshop.portal.example.com (free)' },
		{ id: 'custom', label: 'www.myshop.com (custom domain)' },
	];

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = null;
		loading = true;

		try {
			const body: CreateShopRequest = {
				name: name.trim(),
				domain_type: domainType,
				...(domainType === 'custom' && customDomain.trim()
					? { domain: customDomain.trim() }
					: {}),
			};

			const res = await syncClient.createShop(body);
			shopId = res.shop_id;
			storefrontUrl = res.storefront_url;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create storefront.';
		} finally {
			loading = false;
		}
	}

	function goToDashboard() {
		if (shopId) goto(`/dashboard/${shopId}`);
	}
</script>

<section class="create-section">
	<div class="create-card">
		<h2 class="create-title">Create Your Storefront</h2>
		<p class="create-subtitle">
			Set up your shop's online presence. Pick a name and how you want
			customers to reach you.
		</p>

		<form onsubmit={handleSubmit} class="create-form">
			<div class="field">
				<label class="field-label" for="name">Shop / Organization Name</label>
				<input
					id="name"
					type="text"
					bind:value={name}
					placeholder="e.g. Wajahat's General Store"
					required
					disabled={loading}
				/>
			</div>

			<div class="field">
				<label class="field-label" for="domain-type">Domain Type</label>
				<div class="domain-toggle">
					{#each domainTypes as dt}
						<label class="toggle-item">
							<input
								type="radio"
								name="domainType"
								bind:group={domainType}
								value={dt.id}
								disabled={loading}
							/>
							<span class="toggle-label">{dt.label}</span>
						</label>
					{/each}
				</div>
			</div>

			{#if domainType === 'custom'}
				<div class="field">
					<label class="field-label" for="custom-domain">Custom Domain</label>
					<input
						id="custom-domain"
						type="text"
						bind:value={customDomain}
						placeholder="e.g. www.myshop.com"
						disabled={loading}
					/>
					<p class="field-hint">
						We'll provide DNS TXT records to verify ownership.
					</p>
				</div>
			{/if}

			{#if error}
				<div class="error-banner">{error}</div>
			{/if}

			<div class="form-actions">
				<button type="submit" class="btn-create" disabled={loading}>
					{loading ? 'Creating…' : 'Create Storefront'}
				</button>
			</div>
		</form>

		{#if shopId}
			<div class="success-card">
				<h3 class="success-title">Storefront Created</h3>
				<p class="success-message">
					Your shop is live at:
					<strong>{storefrontUrl}</strong>
				</p>
				<div class="success-actions">
					<button class="btn-go" onclick={goToDashboard}>
						Manage Your Shop
					</button>
					<a href="/" class="btn-back">Create Another</a>
				</div>
			</div>
		{/if}
	</div>
</section>

<style>
	.create-section {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 80vh;
		padding: 2rem 1rem;
		background: #f8fafc;
	}

	.create-card {
		max-width: 520px;
		width: 100%;
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		padding: 2.5rem;
		box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05);
	}

	.create-title {
		font-size: 1.75rem;
		font-weight: 800;
		color: #0f172a;
		margin: 0 0 0.5rem;
		letter-spacing: -0.025em;
	}

	.create-subtitle {
		color: #64748b;
		font-size: 0.95rem;
		line-height: 1.5;
		margin: 0 0 2rem;
	}

	.create-form {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.field-label {
		font-size: 0.875rem;
		font-weight: 600;
		color: #334155;
	}

	input {
		width: 100%;
		padding: 0.75rem;
		font-size: 1rem;
		border: 1px solid #cbd5e1;
		border-radius: 0.5rem;
		background: #ffffff;
		color: #0f172a;
		transition: border-color 0.2s, box-shadow 0.2s;
		font-family: inherit;
	}

	input:focus {
		outline: none;
		border-color: #22d3ee;
		box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.2);
	}

	input:disabled {
		background: #f1f5f9;
		cursor: not-allowed;
	}

	.domain-toggle {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.5rem;
		padding: 0.75rem;
		background: #f8fafc;
	}

	.toggle-item {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		cursor: pointer;
		padding: 0.5rem;
		border-radius: 0.375rem;
		transition: background 0.2s;
	}

	.toggle-item:hover {
		background: #e2e8f0;
	}

	.toggle-item input {
		width: 1rem;
		height: 1rem;
		margin: 0;
		accent-color: #22d3ee;
	}

	.toggle-label {
		font-size: 0.95rem;
		color: #334155;
	}

	.field-hint {
		font-size: 0.8125rem;
		color: #64748b;
		margin-top: 0.25rem;
	}

	.error-banner {
		background: #fef2f2;
		border: 1px solid #fecaca;
		color: #991b1b;
		padding: 0.875rem 1rem;
		border-radius: 0.5rem;
		font-size: 0.875rem;
	}

	.form-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 0.5rem;
	}

	.btn-create {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.875rem 1.75rem;
		background: #0f172a;
		color: #ffffff;
		border: none;
		border-radius: 0.5rem;
		font-weight: 700;
		font-size: 1rem;
		cursor: pointer;
		text-decoration: none;
		transition: all 0.2s;
	}

	.btn-create:hover:not(:disabled) {
		background: #1e293b;
	}

	.btn-create:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.success-card {
		margin-top: 2rem;
		padding: 1.5rem;
		background: #f0fdf4;
		border: 1px solid #bbf7d0;
		border-radius: 0.75rem;
		color: #166534;
	}

	.success-title {
		font-size: 1.125rem;
		font-weight: 800;
		margin: 0 0 0.5rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.success-message {
		font-size: 0.95rem;
		margin: 0 0 1rem;
	}

	.success-actions {
		display: flex;
		gap: 0.75rem;
	}

	.btn-go {
		flex: 1;
		padding: 0.75rem 1rem;
		background: #166534;
		color: #ffffff;
		border: none;
		border-radius: 0.5rem;
		font-weight: 700;
		font-size: 0.9rem;
		cursor: pointer;
		transition: background 0.2s;
	}

	.btn-go:hover {
		background: #15803d;
	}

	.btn-back {
		padding: 0.75rem 1rem;
		color: #64748b;
		text-decoration: none;
		border: 1px solid #e2e8f0;
		border-radius: 0.5rem;
		font-size: 0.9rem;
		transition: all 0.2s;
	}

	.btn-back:hover {
		color: #0f172a;
		border-color: #94a3b8;
	}

	@media (max-width: 640px) {
		.create-card {
			padding: 1.5rem;
		}
	}
</style>
