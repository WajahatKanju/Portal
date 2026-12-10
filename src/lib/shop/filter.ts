interface Searchable {
	id: string;
	name: string;
}

export function filterShops<T extends Searchable>(shops: readonly T[], query: string): T[] {
	const needle = query.trim().toLowerCase();
	if (!needle) return [...shops];
	return shops.filter((shop) => [shop.name, shop.id].some((text) => text.toLowerCase().includes(needle)));
}
