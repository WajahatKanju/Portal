/**
 * Three weeks of believable shop history for local development: sales with
 * line items and payment methods, expenses, and a small treasury. Deterministic
 * per shop (seeded), so screenshots and tests are repeatable. Dev only; it
 * stands in for streams the real POS does not send yet.
 */

export interface HistoryLine { sku: string; name: string; quantity: number; unit_price_minor: string; product?: string; variant?: string }
export interface HistoryOrder {
	order_id: string;
	/** Which counter rang it up, and who was on it. */
	terminal_id: string;
	terminal_name: string;
	cashier: string;
	customer: string;
	status: 'settled' | 'correction' | 'voided';
	currency: string;
	total_minor: string;
	occurred_at: string;
	payment_method: string;
	lines: HistoryLine[];
}
export interface HistoryItem { sku: string; name: string; price: number; cost: number; weight: number; category: string; picture: string; unit: string; lowAt: number; product?: string; variant?: string }
export type CounterKind = 'standard' | 'express' | 'pharmacy' | 'self';
export interface Counter { id: string; name: string; kind: CounterKind; weight: number }
export interface Branch { name: string; scale: number; counters: Counter[]; cashiers: string[] }
export interface HistoryExpense { id: string; category: string; amount_minor: string; currency: string; paid_at: string; note: string; method: string }
export interface HistoryTreasury {
	accounts: { id: string; name: string; kind: string; currency: string; balance_minor: string }[];
	movements: { id: string; account_id: string; direction: 'in' | 'out'; amount_minor: string; currency: string; occurred_at: string; note: string }[];
}

/** Small seeded generator (mulberry32) so the same shop always gets the same history. */
export function seeded(seed: string) {
	let h = 1779033703 ^ seed.length;
	for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
	let a = h >>> 0;
	return () => {
		a |= 0; a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const HOUR_WEIGHT = [0, 0, 0, 0, 0, 0, 0, 1, 3, 5, 6, 8, 10, 9, 6, 5, 6, 8, 11, 12, 9, 5, 2, 0];
const DAY_WEIGHT = [0.9, 0.8, 0.8, 0.85, 0.95, 1.3, 1.4]; // Sunday..Saturday

const pick = <T>(rand: () => number, items: readonly T[], weight: (item: T) => number): T => {
	const total = items.reduce((s, i) => s + weight(i), 0);
	let r = rand() * total;
	for (const item of items) if ((r -= weight(item)) <= 0) return item;
	return items[items.length - 1];
};

const it = (sku: string, name: string, price: number, cost: number, weight: number, category: string, picture: string, unit: string, lowAt: number, extra: Partial<HistoryItem> = {}): HistoryItem =>
	({ sku, name, price, cost, weight, category, picture, unit, lowAt, ...extra });

export const DEMO_ITEMS: HistoryItem[] = [
	it('rice', 'Basmati Rice 5 kg', 245000, 210000, 9, 'Grocery', '🍚', 'bag', 10),
	it('flour', 'Wheat Flour 10 kg', 165000, 148000, 8, 'Grocery', '🌾', 'bag', 8),
	it('sugar', 'Sugar 1 kg', 18000, 16200, 14, 'Grocery', '🧂', 'pack', 10),
	it('oil', 'Cooking Oil 1 L', 56000, 50500, 11, 'Grocery', '🌻', 'bottle', 8),
	it('daal', 'Daal Chana 1 kg', 34000, 29000, 7, 'Grocery', '🫘', 'pack', 6),
	it('tea', 'Green Tea, 100 bags', 62000, 49500, 6, 'Drinks', '🍵', 'box', 10),
	it('juice', 'Mango Juice 1 L', 29000, 24000, 9, 'Drinks', '🧃', 'carton', 12),
	it('water', 'Mineral Water 1.5 L', 10000, 7000, 16, 'Drinks', '💧', 'bottle', 24),
	it('cola', 'Cola 1.5 L', 17000, 13500, 12, 'Drinks', '🥤', 'bottle', 20),
	it('milk', 'Fresh Milk 1 L', 27000, 24500, 15, 'Dairy & eggs', '🥛', 'pack', 10),
	it('eggs', 'Eggs, dozen', 33000, 29500, 10, 'Dairy & eggs', '🥚', 'tray', 6),
	it('butter', 'Butter 200 g', 52000, 45000, 3, 'Dairy & eggs', '🧈', 'pack', 5),
	it('yogurt', 'Yogurt 400 g', 21000, 17500, 8, 'Dairy & eggs', '🥣', 'cup', 8),
	it('bread', 'Sandwich Bread', 18000, 13000, 13, 'Bakery', '🍞', 'loaf', 6),
	it('rusk', 'Cake Rusk 500 g', 38000, 26000, 4, 'Bakery', '🍪', 'pack', 5),
	it('apple', 'Swat Apples', 32000, 23000, 5, 'Fruit & veg', '🍎', 'kg', 15),
	it('banana', 'Bananas, dozen', 19000, 13000, 7, 'Fruit & veg', '🍌', 'dozen', 10),
	it('onion', 'Onions 1 kg', 9000, 6000, 9, 'Fruit & veg', '🧅', 'kg', 20),
	it('soap', 'Bath Soap', 14000, 11200, 8, 'Household', '🧼', 'bar', 12),
	it('powder', 'Washing Powder 1 kg', 48000, 40500, 4, 'Household', '🧺', 'pack', 6),
	it('tissue', 'Tissue Box', 12000, 8500, 6, 'Household', '🧻', 'box', 10),
	it('panadol', 'Panadol 10 tablets', 6500, 5200, 5, 'Pharmacy', '💊', 'strip', 15),
	it('vitc', 'Vitamin C 20 tablets', 38000, 29000, 2, 'Pharmacy', '🍊', 'tube', 6),
	it('sanit', 'Hand Sanitizer 250 ml', 29000, 21000, 3, 'Pharmacy', '🧴', 'bottle', 8),
	it('bandage', 'Bandage Pack', 14000, 9500, 2, 'Pharmacy', '🩹', 'pack', 8),
	it('shirt-s', 'Cotton T-Shirt S', 950000, 620000, 0.6, 'Clothing', '👕', 'piece', 3, { product: 'Cotton T-Shirt', variant: 'S' }),
	it('shirt-m', 'Cotton T-Shirt M', 950000, 620000, 1.2, 'Clothing', '👕', 'piece', 3, { product: 'Cotton T-Shirt', variant: 'M' }),
	it('shirt-l', 'Cotton T-Shirt L', 950000, 620000, 0.9, 'Clothing', '👕', 'piece', 3, { product: 'Cotton T-Shirt', variant: 'L' })
];

const CASHIERS = ['Sana Iqbal', 'Bilal Ahmed', 'Hira Malik', 'Omar Farooq', 'Zainab Raza', 'Usman Tariq', 'Maryam Khan', 'Ali Hassan', 'Noor Fatima', 'Danish Aziz'];
const std = (n: number): Counter[] => Array.from({ length: n }, (_, i) => ({ id: `C${i + 1}`, name: `Counter ${i + 1}`, kind: 'standard' as const, weight: 1 }));

/**
 * The demo chain. Keyed by the last digit of the shop id, so branch N is the same branch every run.
 * Anything else (a shop created from the portal) gets a small default.
 */
export const BRANCHES: Record<string, Branch> = {
	'1': { name: 'Model Town (Main)', scale: 1.5, cashiers: CASHIERS, counters: [...std(4), { id: 'EX', name: 'Express lane', kind: 'express', weight: 1.4 }, { id: 'RX', name: 'Pharmacy counter', kind: 'pharmacy', weight: 0.5 }] },
	'2': { name: 'Gulberg Branch', scale: 1.15, cashiers: CASHIERS.slice(2), counters: [...std(3), { id: 'EX', name: 'Express lane', kind: 'express', weight: 1.2 }] },
	'3': { name: 'DHA Phase 5', scale: 1.3, cashiers: CASHIERS.slice(1, 9), counters: [...std(3), { id: 'SC', name: 'Self-checkout', kind: 'self', weight: 1.1 }, { id: 'RX', name: 'Pharmacy counter', kind: 'pharmacy', weight: 0.6 }] },
	'4': { name: 'Airport Road', scale: 0.6, cashiers: CASHIERS.slice(4, 8), counters: [...std(2), { id: 'EX', name: 'Express lane', kind: 'express', weight: 0.8 }] }
};
export const DEFAULT_BRANCH: Branch = { name: 'Branch', scale: 0.8, cashiers: CASHIERS.slice(0, 3), counters: std(2) };
export const branchFor = (shopId: string): Branch => BRANCHES[shopId.slice(-1)] ?? DEFAULT_BRANCH;

/** Today's shelf for one branch: some products out, some low, most healthy. Seeded, so repeatable. */
export function buildShelf(shopId: string, now: number) {
	const rand = seeded(`shelf:${shopId}`);
	return DEMO_ITEMS.map((item, i) => {
		const roll = rand();
		const onHand = roll < 0.05 ? 0 : roll < 0.17 ? Math.max(1, Math.floor(item.lowAt * rand())) : item.lowAt * 2 + Math.floor(rand() * item.lowAt * 6);
		const reserved = onHand > 6 && rand() < 0.2 ? 2 : 0;
		return {
			sku: item.sku, name: item.name, location: item.category === 'Pharmacy' ? 'Pharmacy' : `Aisle ${1 + (i % 7)}`,
			on_hand: String(onHand), reserved: String(reserved), available: String(onHand - reserved),
			updated_at: new Date(now - (5 + i * 7) * 60_000).toISOString()
		};
	});
}

export const buildCatalog = (now: number) =>
	DEMO_ITEMS.map((item, i) => ({
		id: item.sku, name: item.name, sku: item.sku, price_minor: String(item.price), cost_minor: String(item.cost), category: item.category,
		picture: item.picture, unit: item.unit, low_at: String(item.lowAt), updated_at: new Date(now - (i * 13 + 4) * 60_000).toISOString(),
		...(item.product ? { product: item.product, variant: item.variant } : {})
	}));

export function buildHistory(shopId: string, now: number, days = 21, branch: Branch = branchFor(shopId)): { orders: HistoryOrder[]; expenses: HistoryExpense[]; treasury: HistoryTreasury } {
	const rand = seeded(shopId);
	const scale = branch.scale * (0.9 + rand() * 0.2); // each branch trades at its own volume
	const counterTotal = branch.counters.reduce((t, c) => t + c.weight, 0);
	const currency = 'PKR';
	const orders: HistoryOrder[] = [];
	let seq = 5000;

	const dayStart = new Date(now);
	dayStart.setHours(0, 0, 0, 0);
	for (let back = days; back >= 0; back--) {
		const d = new Date(dayStart);
		d.setDate(d.getDate() - back);
		const base = 34 * scale * DAY_WEIGHT[d.getDay()] * (counterTotal / 5);
		for (let hour = 0; hour < 24; hour++) {
			const expected = (base * HOUR_WEIGHT[hour]) / 112;
			let n = Math.floor(expected) + (rand() < expected % 1 ? 1 : 0);
			while (n-- > 0) {
				const at = d.getTime() + hour * 3_600_000 + Math.floor(rand() * 3_600_000);
				if (at > now) continue;
				const counter = pick(rand, branch.counters, (c) => c.weight);
				const pool = counter.kind === 'pharmacy' ? DEMO_ITEMS.filter((x) => x.category === 'Pharmacy') : DEMO_ITEMS;
				const lineCount = counter.kind === 'express' ? 1 + Math.floor(rand() * 2) : counter.kind === 'pharmacy' ? 1 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 4);
				const lines: HistoryLine[] = [];
				const used = new Set<string>();
				for (let i = 0; i < lineCount; i++) {
					const item = pick(rand, pool, (x) => (counter.kind === 'pharmacy' ? x.weight : x.category === 'Pharmacy' ? x.weight * 0.3 : x.weight));
					if (used.has(item.sku)) continue;
					used.add(item.sku);
					lines.push({
						sku: item.sku, name: item.name, quantity: item.price > 200000 ? 1 : 1 + Math.floor(rand() * (counter.kind === 'express' ? 2 : 3)),
						unit_price_minor: String(item.price),
						...(item.product ? { product: item.product, variant: item.variant } : {})
					});
				}
				const roll = rand();
				const status = roll < 0.03 ? 'correction' : roll < 0.045 ? 'voided' : 'settled';
				const total = lines.reduce((s, l) => s + l.quantity * Number(l.unit_price_minor), 0);
				const pay = pick(rand, ['Cash', 'Card', 'Credit', 'Wallet'], (m) => ({ Cash: 58, Card: 28, Credit: 9, Wallet: 5 })[m]!);
				seq += 1;
				const ci = branch.counters.indexOf(counter);
				const cashier = branch.cashiers[(ci + (hour >= 15 ? 1 : 0)) % branch.cashiers.length];
				orders.push({
					order_id: `${shopId.slice(-1)}-${seq}`, terminal_id: counter.id, terminal_name: counter.name, cashier, customer: pay === 'Credit' ? 'Account customer' : 'Walk-in', status, currency,
					total_minor: String(total), occurred_at: new Date(at).toISOString(), payment_method: pay, lines
				});
			}
		}
	}
	orders.sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));

	const expenses: HistoryExpense[] = [];
	const spend = (back: number, category: string, amount: number, note: string, method = 'Cash') => {
		const d = new Date(dayStart);
		d.setDate(d.getDate() - back);
		d.setHours(9 + Math.floor(rand() * 8), Math.floor(rand() * 60));
		if (d.getTime() > now) return;
		expenses.push({ id: `exp-${expenses.length + 1}`, category, amount_minor: String(Math.round(amount)), currency, paid_at: d.toISOString(), note, method });
	};
	for (let back = days; back >= 0; back--) {
		if (rand() < 0.55) spend(back, 'Supplies', (2000 + rand() * 9000) * 100 / 10, 'Bags, cleaning, tape');
		if (rand() < 0.3) spend(back, 'Transport', (800 + rand() * 2500) * 10, 'Delivery from market');
		if (rand() < 0.2) spend(back, 'Staff meals', (1200 + rand() * 1800) * 10, 'Lunch');
	}
	spend(Math.min(days, 19), 'Rent', 8_500_000, 'Monthly shop rent', 'Bank');
	spend(Math.min(days, 12), 'Electricity', 2_950_000, 'Utility bill', 'Bank');
	spend(Math.min(days, 7), 'Salaries', 6_000_000, 'Weekly wages', 'Cash');
	spend(Math.min(days, 14), 'Salaries', 6_000_000, 'Weekly wages', 'Cash');
	spend(Math.min(days, 5), 'Repairs', 1_400_000, 'Freezer service', 'Cash');
	expenses.sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

	// Treasury: cash sales in, expenses out, and a bank deposit each few days.
	const movements: HistoryTreasury['movements'] = [];
	const cashByDay = new Map<number, number>();
	for (const o of orders) {
		if (o.status !== 'settled' || o.payment_method !== 'Cash') continue;
		const t = new Date(o.occurred_at);
		t.setHours(0, 0, 0, 0);
		cashByDay.set(t.getTime(), (cashByDay.get(t.getTime()) ?? 0) + Number(o.total_minor));
	}
	let cash = 0;
	let bank = 0;
	let ref = 0;
	const move = (day: number, hour: number, account: string, direction: 'in' | 'out', amount: number, note: string) => {
		const at = day + hour * 3_600_000;
		if (at > now || amount <= 0) return;
		movements.push({ id: `mv-${++ref}`, account_id: account, direction, amount_minor: String(Math.round(amount)), currency, occurred_at: new Date(at).toISOString(), note });
		if (account === 'cash') cash += direction === 'in' ? amount : -amount;
		else bank += direction === 'in' ? amount : -amount;
	};
	const opening = 4_000_000;
	cash += opening;
	bank += 25_000_000;
	for (let back = days; back >= 0; back--) {
		const d = new Date(dayStart);
		d.setDate(d.getDate() - back);
		move(d.getTime(), 21, 'cash', 'in', cashByDay.get(d.getTime()) ?? 0, 'Cash sales');
		if (back % 4 === 0 && back > 0) {
			const dep = Math.floor((cashByDay.get(d.getTime()) ?? 0) * 0.8);
			move(d.getTime(), 22, 'cash', 'out', dep, 'Deposit to bank');
			move(d.getTime(), 22, 'bank', 'in', dep, 'Deposit from cash drawer');
		}
	}
	for (const e of expenses) {
		const t = new Date(e.paid_at);
		const midnight = new Date(t).setHours(0, 0, 0, 0);
		move(midnight, t.getHours(), e.method === 'Bank' ? 'bank' : 'cash', 'out', Number(e.amount_minor), `${e.category}: ${e.note}`);
	}
	movements.sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));

	const treasury: HistoryTreasury = {
		accounts: [
			{ id: 'cash', name: 'Cash drawer', kind: 'cash', currency, balance_minor: String(Math.round(cash)) },
			{ id: 'bank', name: 'Meezan current account', kind: 'bank', currency, balance_minor: String(Math.round(bank)) },
			{ id: 'wallet', name: 'Easypaisa wallet', kind: 'wallet', currency, balance_minor: String(Math.round(400_000 + rand() * 900_000)) }
		],
		movements
	};
	return { orders, expenses, treasury };
}
