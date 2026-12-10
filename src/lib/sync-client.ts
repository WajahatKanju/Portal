const SYNC_URL = import.meta.env.PUBLIC_SYNC_URL || 'http://localhost:8081';

export interface CreateShopRequest {
	name: string;
	domain_type: 'subdomain' | 'custom';
	domain?: string;
}

export interface CreateShopResponse {
	shop_id: string;
	subdomain: string | null;
	status: string;
	storefront_url: string;
}

export interface ShopStatus {
	linked: boolean;
	storefront_url: string | null;
	shop_id: string | null;
}

class SyncClient {
	private base: string;

	constructor(base: string = SYNC_URL) {
		this.base = base;
	}

	private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
		const res = await fetch(`${this.base}${path}`, {
			headers: {
				'Content-Type': 'application/json',
				...options.headers,
			},
			...options,
		});
		if (!res.ok) {
			const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
			throw new Error(`Sync API error: ${res.status} ${res.statusText} — ${body.error?.message ?? 'unknown'}`);
		}
		return ((await res.json()) as { data: T }).data;
	}

	async createShop(body: CreateShopRequest): Promise<CreateShopResponse> {
		return this.request<CreateShopResponse>('/v1/shops', {
			method: 'POST',
			body: JSON.stringify(body),
		});
	}

	async getShopStatus(shopId: string): Promise<ShopStatus> {
		return this.request<ShopStatus>(`/v1/shops/${shopId}`);
	}
}

export const syncClient = new SyncClient();

async function linkShop(
	shopId: string,
	claimCode: string,
	socketBase: string = SYNC_URL
): Promise<{ linked: boolean; shop_id: string }> {
	return this.request<{ linked: boolean; shop_id: string }>(
		`/v1/shops/${encodeURIComponent(shopId)}/link`,
		{ method: 'POST', body: JSON.stringify({ claim_code: claimCode }) }
	);
}

async function linkShop(
	shopId: string,
	claimCode: string,
	socketBase: string = SYNC_URL
): Promise<{ linked: boolean; shop_id: string }> {
	return this.request<{ linked: boolean; shop_id: string }>(
		`/v1/shops/${encodeURIComponent(shopId)}/link`,
		{ method: 'POST', body: JSON.stringify({ claim_code: claimCode }) }
	);
}
async function linkShop(
	shopId: string,
	claimCode: string
): Promise<{ linked: boolean; shop_id: string }> {
	return this.request<{ linked: boolean; shop_id: string }>(
		`/v1/shops/${encodeURIComponent(shopId)}/link`,
		{ method: 'POST', body: JSON.stringify({ claim_code: claimCode }) }
	);
}
async function linkShop(
	shopId: string,
	claimCode: string
): Promise<{ linked: boolean; shop_id: string }> {
	return this.request<{ linked: boolean; shop_id: string }>(
		`/v1/shops/${encodeURIComponent(shopId)}/link`,
		{ method: 'POST', body: JSON.stringify({ claim_code: claimCode }) }
	);
}
