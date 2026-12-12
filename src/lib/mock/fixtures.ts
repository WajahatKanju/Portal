/** Mock data for design work. Shapes match what the pages already render, so swapping in
 *  the real loaders later means changing where the data comes from, not the components. */

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export type MockShop = { id: string; name: string; status: 'active' | 'pending'; main: boolean };
export type MockStock = {
	name: string;
	sku: string;
	location: string;
	onHand: number;
	reserved: number;
	available: number;
	lowStock: boolean;
	updatedAt: string;
};
export type MockOrder = {
	orderId: string;
	occurredAt: string;
	status: 'settled' | 'correction' | 'voided';
	paymentMethod: string;
	totalMinor: number;
	currency: string;
};

export const shops: MockShop[] = [
	{ id: 'shop_7f3a9c21', name: "Wajahat's General Store", status: 'active', main: true },
	{ id: 'shop_b81e04d7', name: 'Mingora Bakery', status: 'active', main: false },
	{ id: 'shop_52c9ae10', name: 'Swat Fresh Fruits', status: 'pending', main: false }
];

export const inventory: MockStock[] = [
	{ name: 'Basmati Rice 5kg', sku: 'RICE-5KG', location: 'Main', onHand: 42, reserved: 2, available: 40, lowStock: false, updatedAt: ago(4) },
	{ name: 'Cooking Oil 1L', sku: 'OIL-1L', location: 'Main', onHand: 6, reserved: 1, available: 5, lowStock: true, updatedAt: ago(18) },
	{ name: 'Green Tea 100 bags', sku: 'TEA-GRN-100', location: 'Main', onHand: 120, reserved: 0, available: 120, lowStock: false, updatedAt: ago(95) },
	{ name: 'Sugar 1kg', sku: 'SUGAR-1KG', location: 'Counter', onHand: 3, reserved: 0, available: 3, lowStock: true, updatedAt: ago(7) },
	{ name: 'Wheat Flour 10kg', sku: 'FLOUR-10KG', location: 'Main', onHand: 28, reserved: 4, available: 24, lowStock: false, updatedAt: ago(240) }
];

export const orders: MockOrder[] = [
	{ orderId: 'ORD-10492', occurredAt: ago(6), status: 'settled', paymentMethod: 'Cash', totalMinor: 285000, currency: 'PKR' },
	{ orderId: 'ORD-10491', occurredAt: ago(31), status: 'settled', paymentMethod: 'Card', totalMinor: 1249900, currency: 'PKR' },
	{ orderId: 'ORD-10490', occurredAt: ago(58), status: 'correction', paymentMethod: 'Cash', totalMinor: 99000, currency: 'PKR' },
	{ orderId: 'ORD-10489', occurredAt: ago(130), status: 'voided', paymentMethod: 'Card', totalMinor: 540000, currency: 'PKR' }
];
