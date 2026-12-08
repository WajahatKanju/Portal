/** Pure shop rules. No Svelte, no fetch, no storage. */

export type DomainType = 'subdomain' | 'custom';

export interface ShopDraft {
	name: string;
	domainType: DomainType;
	customDomain: string;
}

export interface DraftErrors {
	name?: string;
	customDomain?: string;
}

/** A shop this browser knows about. The server has no "list shops" endpoint. */
export interface SavedShop {
	shopId: string;
	name: string;
	storefrontUrl: string | null;
	domainType: DomainType | null;
	addedAt: string;
}

export const MAX_NAME_LENGTH = 100;

const HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeHost(value: string): string {
	return value.trim().toLowerCase();
}

export function validateDraft(draft: ShopDraft): DraftErrors {
	const errors: DraftErrors = {};
	const length = [...draft.name.trim()].length;

	if (length === 0) errors.name = 'Enter your shop name.';
	else if (length > MAX_NAME_LENGTH) errors.name = `Use ${MAX_NAME_LENGTH} characters or fewer.`;

	if (draft.domainType === 'custom' && !HOSTNAME.test(normalizeHost(draft.customDomain))) {
		errors.customDomain = 'Enter a domain like www.myshop.com, without https:// or a path.';
	}
	return errors;
}

export function toCreateRequest(draft: ShopDraft) {
	const name = draft.name.trim();
	return draft.domainType === 'custom'
		? { name, domain_type: 'custom' as const, domain: normalizeHost(draft.customDomain) }
		: { name, domain_type: 'subdomain' as const };
}

/** Preview only. The server decides the real subdomain. */
export function previewSlug(name: string): string {
	const slug = name
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug || 'your-shop';
}

export function safeWebUrl(url: string | null): string | null {
	return url && /^https?:\/\//i.test(url) ? url : null;
}

export function rememberShop(shops: SavedShop[], shop: SavedShop): SavedShop[] {
	return [shop, ...forgetShop(shops, shop.shopId)];
}

export function forgetShop(shops: SavedShop[], shopId: string): SavedShop[] {
	return shops.filter((s) => s.shopId !== shopId);
}

export function searchShops(shops: SavedShop[], query: string): SavedShop[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return shops;
	return shops.filter((s) =>
		[s.name, s.shopId, s.storefrontUrl ?? ''].some((v) => v.toLowerCase().includes(needle))
	);
}

export function initials(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	return words.slice(0, 2).map((w) => [...w][0].toUpperCase()).join('') || '?';
}

export function parseSavedShops(raw: string | null): SavedShop[] {
	try {
		const data: unknown = JSON.parse(raw ?? '[]');
		if (!Array.isArray(data)) return [];
		return data.filter(
			(s): s is SavedShop => typeof s?.shopId === 'string' && typeof s?.name === 'string'
		);
	} catch {
		return [];
	}
}

/** Turns what the sync client throws into words a shop owner can act on. */
export function describeFailure(failure: unknown, syncUrl: string): string {
	if (failure instanceof TypeError) {
		return `Can't reach the sync server at ${syncUrl}. Check that it is running and allows this origin (CORS).`;
	}
	const message = failure instanceof Error ? failure.message : '';
	const status = /Sync API error: (\d{3})/.exec(message)?.[1];
	const detail = message.split(' — ')[1];

	if (status === '400') return detail ?? 'The server rejected those details.';
	if (status === '404') return 'The server has no shop or endpoint at that address.';
	if (status === '409') return 'That address is already taken. Try a different name or domain.';
	return message || 'Something went wrong. Try again.';
}
