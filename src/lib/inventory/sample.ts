/** Example products for design work. Delete once real data is connected. */
import { today } from './model';
import type { Activity, Batch, Product, Shop } from './model';

export const shops: Shop[] = [
	{ id: 'main', name: 'Main Bazaar Store' },
	{ id: 'bakery', name: 'Mingora Bakery' },
	{ id: 'fruit', name: 'Swat Fresh Fruits' }
];

type Row = [
	id: string, name: string, picture: string, category: string, unit: string,
	price: number, cost: number, lowAt: number,
	stock: Record<string, [onShelf: number, setAside?: number]>
];

// Prices are in rupees here and turned into paisa below.
const rows: Row[] = [
	['rice', 'Basmati Rice 5 kg', '🍚', 'Grocery', 'bag', 2450, 2100, 10, { main: [42, 2] }],
	['flour', 'Wheat Flour 10 kg', '🌾', 'Grocery', 'bag', 1650, 1480, 8, { main: [28, 4], bakery: [12] }],
	['sugar', 'Sugar 1 kg', '🧂', 'Grocery', 'pack', 180, 162, 10, { main: [3], bakery: [25] }],
	['oil', 'Cooking Oil 1 L', '🌻', 'Grocery', 'bottle', 560, 505, 8, { main: [6, 1] }],
	['daal', 'Daal Chana 1 kg', '🫘', 'Grocery', 'pack', 340, 290, 6, { main: [19] }],
	['tea', 'Green Tea, 100 bags', '🍵', 'Drinks', 'box', 620, 495, 10, { main: [120] }],
	['juice', 'Mango Juice 1 L', '🧃', 'Drinks', 'carton', 290, 240, 12, { main: [34], fruit: [9] }],
	['water', 'Mineral Water 1.5 L', '💧', 'Drinks', 'bottle', 100, 70, 24, { main: [0], fruit: [0] }],
	['milk', 'Fresh Milk 1 L', '🥛', 'Dairy & eggs', 'pack', 270, 245, 10, { main: [14], bakery: [8] }],
	['eggs', 'Eggs, dozen', '🥚', 'Dairy & eggs', 'tray', 330, 295, 6, { main: [22], bakery: [30] }],
	['butter', 'Butter 200 g', '🧈', 'Dairy & eggs', 'pack', 520, 450, 5, { bakery: [4] }],
	['bread', 'Sandwich Bread', '🍞', 'Bakery', 'loaf', 180, 130, 6, { bakery: [17, 3] }],
	['rusk', 'Cake Rusk 500 g', '🍪', 'Bakery', 'pack', 380, 260, 5, { bakery: [0] }],
	['apple', 'Swat Apples', '🍎', 'Fruit', 'kg', 320, 230, 15, { fruit: [64] }],
	['peach', 'Peaches', '🍑', 'Fruit', 'kg', 280, 200, 15, { fruit: [11] }],
	['soap', 'Bath Soap', '🧼', 'Household', 'bar', 140, 112, 12, { main: [58] }],
	['powder', 'Washing Powder 1 kg', '🧺', 'Household', 'pack', 480, 405, 6, { main: [5] }]
];

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function activityFor(index: number, shopId: string): Activity[] {
	return [
		{ shopId, at: minutesAgo(12 + index * 7), kind: 'sold', quantity: 2 },
		{ shopId, at: minutesAgo(180 + index * 11), kind: 'sold', quantity: 5 },
		{ shopId, at: minutesAgo(1600 + index * 23), kind: 'delivery', quantity: 24 }
	];
}

/** Dates are counted from today, so the examples never go stale. */
const inDays = (days: number) => today(new Date(Date.now() + days * 86_400_000));

const batches: Record<string, Batch[]> = {
	milk: [
		{ id: 'm1', number: 'M-204', shopId: 'main', quantity: 5, expiresOn: inDays(2) },
		{ id: 'm2', number: 'M-211', shopId: 'main', quantity: 9, expiresOn: inDays(9) },
		{ id: 'm3', number: 'M-209', shopId: 'bakery', quantity: 8, expiresOn: inDays(6) }
	],
	butter: [
		{ id: 'b1', number: 'BT-17', shopId: 'bakery', quantity: 1, expiresOn: inDays(-3) },
		{ id: 'b2', number: 'BT-22', shopId: 'bakery', quantity: 3, expiresOn: inDays(60) }
	],
	juice: [{ id: 'j1', number: 'JC-08', shopId: 'main', quantity: 34, expiresOn: inDays(150) }]
};

// Fresh food warns closer to the date than tinned or boxed goods.
const warnDays: Record<string, number> = { milk: 3, butter: 14 };

const shirt: Product = {
	id: 'shirt',
	name: 'Cotton T-Shirt',
	picture: '👕',
	category: 'Clothing',
	unit: 'piece',
	lowAt: 3,
	priceMinor: 95000,
	costMinor: 62000,
	stock: [],
	variants: [
		{ id: 's', name: 'Small', code: '8964020001', stock: [{ shopId: 'main', onShelf: 12, setAside: 0 }] },
		{ id: 'm', name: 'Medium', code: '8964020002', stock: [{ shopId: 'main', onShelf: 2, setAside: 0 }] },
		{ id: 'l', name: 'Large', code: '8964020003', priceMinor: 105000, costMinor: 70000, stock: [{ shopId: 'main', onShelf: 8, setAside: 1 }] }
	]
};

export function sampleProducts(): Product[] {
	const simple: Product[] = rows.map(([id, name, picture, category, unit, price, cost, lowAt, stock], index) => ({
		id,
		name,
		picture,
		category,
		unit,
		code: `89640${String(10000 + index * 37)}`,
		priceMinor: price * 100,
		costMinor: cost * 100,
		lowAt,
		stock: Object.entries(stock).map(([shopId, [onShelf, setAside = 0]]) => ({ shopId, onShelf, setAside })),
		activity: activityFor(index, Object.keys(stock)[0]),
		batches: batches[id],
		warnDays: warnDays[id]
	}));
	return [...simple, structuredClone(shirt)];
}
