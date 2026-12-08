/** Anti-corruption layer over server/sync. The UI talks only to this file. */
import { syncClient } from '../sync-client';
import { describeFailure, toCreateRequest, type ShopDraft } from './domain';

export const SYNC_URL: string = import.meta.env.PUBLIC_SYNC_URL || 'http://localhost:8081';

export function createShop(draft: ShopDraft) {
	return syncClient.createShop(toCreateRequest(draft));
}

export function fetchShopStatus(shopId: string) {
	return syncClient.getShopStatus(encodeURIComponent(shopId));
}

export async function isSyncHealthy(): Promise<boolean> {
	try {
		const res = await fetch(`${SYNC_URL}/healthz`, { signal: AbortSignal.timeout(5000) });
		return res.ok;
	} catch {
		return false;
	}
}

export function explain(failure: unknown): string {
	return describeFailure(failure, SYNC_URL);
}
