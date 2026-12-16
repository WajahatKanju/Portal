<script lang="ts">
	import { goto } from '$app/navigation';
	import { SYNC_URL } from '../shop/gateway';
	import { listShops, removeShop, saveShop } from '../shop/registry';
	import { isLocalHost, isLocalUrl } from './local';

	// Layout only loads this component in dev builds on a loopback host. Checked
	// again here so it can never act on a real address.
	const onLocalhost = typeof location !== 'undefined' && isLocalHost(location.hostname);
	const mockReachable = isLocalUrl(SYNC_URL);

	let open = $state(false);
	let busy = $state(false);
	let message = $state<string | null>(null);
	let syncUp = $state(true);
	let linked = $state(false);

	class NotMock extends Error {}

	async function control<T = Record<string, unknown>>(action: string, body: object = {}): Promise<T> {
		const res = await fetch(`${SYNC_URL}/__mock/${action}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});
		// A real Sync answers every /__mock/ path with 404: that is not the mock.
		if (res.status === 404) throw new NotMock();
		if (!res.ok) throw new Error(`mock responded ${res.status}`);
		return ((await res.json()) as { data: T }).data;
	}

	async function run(done: string, action: () => Promise<void>) {
		busy = true;
		message = null;
		try {
			await action();
			message = done;
		} catch (e) {
			message =
				e instanceof NotMock
					? `${SYNC_URL} is a real Sync server, not the mock. Stop the portal and run \`npm run dev\` again: it starts its own mock on a free port.`
					: `Mock sync not reachable at ${SYNC_URL}. \`npm run dev\` starts it for you; if you started the portal another way, run \`npm run dev:mock\`.`;
		} finally {
			busy = false;
		}
	}

	const seed = () =>
		run('Test shop ready', async () => {
			const shop = await control<{ shop_id: string; name: string; storefront_url: string }>('seed');
			saveShop({
				shopId: shop.shop_id,
				name: shop.name,
				storefrontUrl: shop.storefront_url,
				domainType: 'subdomain',
				addedAt: new Date().toISOString()
			});
			open = false;
			await goto(`/dashboard/${encodeURIComponent(shop.shop_id)}`);
		});

	const toggleSync = () =>
		run(syncUp ? 'Sync server is now down' : 'Sync server is back up', async () => {
			await control('health', { up: !syncUp });
			syncUp = !syncUp;
		});

	const toggleLinked = () =>
		run(linked ? 'POS unlinked' : 'POS linked', async () => {
			await control('link', { linked: !linked });
			linked = !linked;
		});

	const resetMock = () =>
		run('Mock reset', async () => {
			await control('reset');
			syncUp = true;
			linked = false;
		});

	function clearBrowser() {
		for (const shop of listShops()) removeShop(shop.shopId);
		message = 'Saved shops cleared';
		void goto('/shops', { invalidateAll: true });
	}
</script>

{#if onLocalhost}
	<div class="dev-tools">
		{#if open}
			<div class="panel" role="dialog" aria-label="Developer tools" id="dev-tools-panel">
				<strong>Dev tools</strong>
				{#if !mockReachable}
					<p class="warn">
						PUBLIC_SYNC_URL points at a real server ({SYNC_URL}). Mock actions are off so test data
						never lands there.
					</p>
				{/if}
				<button type="button" onclick={seed} disabled={busy || !mockReachable}>Seed test shop &amp; open dashboard</button>
				<button type="button" onclick={toggleSync} disabled={busy || !mockReachable}>
					{syncUp ? 'Simulate sync server down' : 'Bring sync server back'}
				</button>
				<button type="button" onclick={toggleLinked} disabled={busy || !mockReachable}>
					{linked ? 'Simulate POS unlinked' : 'Simulate POS linked'}
				</button>
				<button type="button" onclick={resetMock} disabled={busy || !mockReachable}>Reset mock server</button>
				<button type="button" onclick={clearBrowser} disabled={busy}>Clear saved shops</button>
				<p class="status" role="status">{message ?? ''}</p>
			</div>
		{/if}
		<button
			type="button"
			class="fab"
			aria-expanded={open}
			aria-controls="dev-tools-panel"
			aria-label="Dev tools"
			onclick={() => (open = !open)}>🛠</button>
	</div>
{/if}

<style>
	.dev-tools {
		position: fixed; z-index: 1000; display: grid; gap: 10px; justify-items: end;
		right: max(16px, env(safe-area-inset-right)); bottom: max(16px, env(safe-area-inset-bottom));
		font: 13px/1.4 system-ui, sans-serif;
	}
	/* Phones have a bottom tab bar (about 64px); stay clear of it. */
	@media (max-width: 979px) {
		.dev-tools { bottom: calc(76px + env(safe-area-inset-bottom, 0px)); }
	}
	.fab {
		width: 48px; height: 48px; border-radius: 50%; border: 2px dashed #888; cursor: pointer;
		background: #222; color: #fff; font-size: 20px; box-shadow: 0 4px 16px #0006;
	}
	.panel {
		display: grid; gap: 8px; width: min(300px, calc(100vw - 32px)); padding: 14px;
		background: #222; color: #fff; border: 1px dashed #888; border-radius: 12px; box-shadow: 0 8px 28px #0008;
	}
	.panel button {
		min-height: 36px; padding: 0 10px; text-align: left; cursor: pointer;
		background: #333; color: #fff; border: 1px solid #555; border-radius: 8px; font: inherit;
	}
	.panel button:hover:not(:disabled) { background: #444; }
	.panel button:disabled { opacity: 0.45; cursor: not-allowed; }
	.warn { margin: 0; color: #ffcf8a; }
	.status { margin: 0; min-height: 1.4em; color: #b7e3a1; }
</style>
