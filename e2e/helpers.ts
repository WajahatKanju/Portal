import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const MOCK = 'http://localhost:8181';
export const SEED_ID = '00000000-0000-4000-8000-0000000000aa';

export const resetMock = (request: APIRequestContext) => request.post(`${MOCK}/__mock/reset`);
export const setSyncUp = (request: APIRequestContext, up: boolean) =>
	request.post(`${MOCK}/__mock/health`, { data: { up } });
/** Flips every shop's "POS linked" state, like a POS finishing enrollment. */
export const setLinked = (request: APIRequestContext, linked: boolean) =>
	request.post(`${MOCK}/__mock/link`, { data: { linked } });

/** Same effect as the dev button's "Seed test shop", without going through the UI. */
export async function seedTestShop(page: Page, request: APIRequestContext) {
	const res = await request.post(`${MOCK}/__mock/seed`);
	expect(res.ok()).toBe(true);
	const { data } = await res.json();
	await page.addInitScript((shop) => {
		// Only seed a fresh browser, so renames/removals survive reloads within a test.
		if (localStorage.getItem('portal.shops.v1') !== null) return;
		localStorage.setItem('portal.shops.v1', JSON.stringify([{
			shopId: shop.shop_id, name: shop.name, storefrontUrl: shop.storefront_url,
			domainType: 'subdomain', addedAt: new Date().toISOString()
		}]));
	}, data);
	return data as { shop_id: string; name: string; storefront_url: string };
}
