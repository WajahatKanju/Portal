/** Everything the landing page says, in one place. Change a status here and every card follows. */

export type St = 'now' | 'rolling' | 'soon';
export const stText: Record<St, string> = { now: 'Ready now', rolling: 'Rolling out', soon: 'Coming soon' };
export const stTone = { now: 'ok', rolling: 'warn', soon: 'neutral' } as const;

export const stock: { name: string; pct: number; low?: boolean }[] = [
	{ name: 'Rice', pct: 82 },
	{ name: 'Cooking oil', pct: 14, low: true },
	{ name: 'Tea', pct: 56 },
	{ name: 'Sugar', pct: 9, low: true },
	{ name: 'Flour', pct: 68 }
];
export const week: { d: string; v: number; best?: boolean }[] = [
	{ d: 'Mon', v: 55 }, { d: 'Tue', v: 42 }, { d: 'Wed', v: 60 }, { d: 'Thu', v: 48 },
	{ d: 'Fri', v: 92 }, { d: 'Sat', v: 100, best: true }, { d: 'Sun', v: 70 }
];
export const day = [
	{ time: '9:05 am', title: 'First sale of the day', text: 'Rs 850 rings up at the counter. You see it on your phone before your tea is cold.' },
	{ time: '11:30 am', title: 'Cooking oil is running low', text: 'You get a heads-up while there is still time to reorder.' },
	{ time: '2:15 pm', title: 'A customer orders for pickup', text: 'You tell them it is ready with one WhatsApp message.' },
	{ time: '9:00 pm', title: 'Shop closes', text: 'Today’s total is already added up. Nothing to count twice.' }
];
export const roles = ['Owner', 'Manager', 'Cashier'];
export const perms: [string, number[]][] = [
	['Make sales', [1, 1, 1]],
	['See today’s sales', [1, 1, 0]],
	['Adjust stock', [1, 1, 0]],
	['Change prices', [1, 0, 0]],
	['Add or remove staff', [1, 0, 0]]
];
export const steps = ['Received', 'Packing', 'Ready', 'Picked up'];
export const shops = [
	{ name: 'Main Bazaar Shop', sales: 'Rs 48,250', open: true },
	{ name: 'Saidu Road Branch', sales: 'Rs 31,900', open: true },
	{ name: 'Fruit Stall', sales: 'Closed for today', open: false }
];
export const faqs: [string, string][] = [
	['Can I run several counters and branches?', 'Yes. Counters in the same shop find each other automatically and stay in step, even with no internet. Branches in different places all report to the same portal.'],
	['What can I run it on?', 'Windows computers, Macs and Android devices. The same shop, the same numbers, on all of them.'],
	['Can I use more than one WhatsApp number?', 'Yes. You can link several numbers, for example one for each shop.'],
	['Do I have to change how I sell?', 'No. You keep using your billing counter (POS) exactly as you do now. Portal simply lets you look in on your shop from anywhere.'],
	['What if my shop’s internet goes down?', 'The shop keeps selling. When the internet is back, everything catches up on its own.'],
	['Can other people see my shop?', 'No. Only you can open it, and you prove it is you with a code from your phone. Other businesses can never see yours.'],
	['Is an online storefront required?', 'Not at all. It is an optional extra you can add later, if you ever want one.']
];

type Item = { icon: string; title: string; text: string; s: St };
export const areas: { id: string; label: string; blurb: string; items: Item[] }[] = [
	{ id: 'sell', label: 'Sell', blurb: 'Ring up sales fast, at the counter or for pickup.', items: [
		{ icon: 'receipt', title: 'Fast billing', text: 'Ring up a sale in seconds, even when the queue is long.', s: 'now' },
		{ icon: 'bag', title: 'Orders', text: 'Take pickup and online orders and follow each one to the end.', s: 'now' },
		{ icon: 'tag', title: 'Prices and offers', text: 'Set a price once and every shop follows it.', s: 'now' },
		{ icon: 'people', title: 'Your customers', text: 'Know who your regulars are and what they like to buy.', s: 'now' }
	] },
	{ id: 'stock', label: 'Stock', blurb: 'Know what you have, what you need and who to buy it from.', items: [
		{ icon: 'box', title: 'Products', text: 'Organise everything you sell into categories, sizes and variations.', s: 'now' },
		{ icon: 'bars', title: 'Stock levels', text: 'See what is on the shelf, and get warned before it runs out.', s: 'now' },
		{ icon: 'truck', title: 'Buying from suppliers', text: 'Order from your suppliers and keep track of what you bought.', s: 'now' },
		{ icon: 'clock', title: 'Supplier insights', text: 'See whose stock is about to expire and whose sells the most.', s: 'now' }
	] },
	{ id: 'money', label: 'Money', blurb: 'Every rupee accounted for, without a notebook.', items: [
		{ icon: 'wallet', title: 'Money accounts', text: 'Cash, bank and wallet balances, all in one place.', s: 'now' },
		{ icon: 'card', title: 'Who paid with what', text: 'See how each customer paid, so the numbers always match.', s: 'now' },
		{ icon: 'calc', title: 'Expenses', text: 'Write down rent, bills and salaries and see where money goes.', s: 'now' },
		{ icon: 'bank', title: 'Online banking', text: 'Connect your bank so your balances update by themselves.', s: 'soon' }
	] },
	{ id: 'know', label: 'Understand', blurb: 'Clear answers, not piles of numbers.', items: [
		{ icon: 'moon', title: 'Daily summary', text: 'Today’s total is already added up when you close.', s: 'now' },
		{ icon: 'trophy', title: 'Best sellers', text: 'See what flies off the shelf and what just sits there.', s: 'now' },
		{ icon: 'calendar', title: 'Busiest days', text: 'Plan your stock and your staff around the days that matter.', s: 'now' }
	] },
	{ id: 'reach', label: 'Reach customers', blurb: 'Stay in touch, and let people find you.', items: [
		{ icon: 'chat', title: 'WhatsApp messages', text: 'Message customers from your own shop number.', s: 'now' },
		{ icon: 'phone', title: 'More than one number', text: 'Link several WhatsApp numbers, one for each shop if you like.', s: 'now' },
		{ icon: 'globe', title: 'Online storefront', text: 'Choose a look and the pages you want, all from here.', s: 'rolling' },
		{ icon: 'phone', title: 'Customer app', text: 'Shoppers open an app and see your shop and what you sell.', s: 'soon' },
		{ icon: 'store', title: 'Open right now', text: 'Customers can see when your shop is online.', s: 'soon' },
		{ icon: 'pin', title: 'Find you on the map', text: 'Your shop location, with GPS directions.', s: 'soon' },
		{ icon: 'chat', title: 'Chat in the app', text: 'Customers message you without leaving the app.', s: 'soon' },
		{ icon: 'pin', title: 'Deliveries', text: 'Send orders out and follow them to the door.', s: 'soon' }
	] },
	{ id: 'run', label: 'Run it your way', blurb: 'Fits the way you already work.', items: [
		{ icon: 'store', title: 'Many shops', text: 'Manage every shop you own with one login.', s: 'now' },
		{ icon: 'offline', title: 'Works offline', text: 'Keep selling when the internet goes down.', s: 'now' },
		{ icon: 'screen', title: 'Any device', text: 'Use Windows computers, Macs and Android devices.', s: 'now' },
		{ icon: 'key', title: 'Team sign-ins', text: 'Give each person their own sign-in and set what they can do.', s: 'now' }
	] }
];
const allItems = areas.flatMap((a) => a.items);
export const readyCount = allItems.filter((i) => i.s === 'now').length;
export const tally = (['now', 'rolling', 'soon'] as St[]).map((k) => ({ k, n: allItems.filter((i) => i.s === k).length }));
export const totalCaps = tally.reduce((t, x) => t + x.n, 0);

export const accounts = [
	{ name: 'Cash drawer', amount: 85400 },
	{ name: 'Bank account', amount: 412000 },
	{ name: 'Mobile wallet', amount: 23750 }
];
export const paid = [
	{ how: 'Cash', pct: 58, k: 'a' },
	{ how: 'Card', pct: 27, k: 'b' },
	{ how: 'Mobile wallet', pct: 15, k: 'c' }
];
export const expenses = [['Shop rent', 'Rs 45,000'], ['Electricity', 'Rs 6,500'], ['Salaries', 'Rs 60,000']];
export const suppliers = [
	{ name: 'Fresh Dairy Co.', note: '12 items expiring soon', warn: true },
	{ name: 'Sweet Foods', note: 'Your best seller', warn: false },
	{ name: 'City Wholesale', note: 'Always on time', warn: false }
];
export const regulars = [
	{ name: 'Sana', visits: 14, total: 'Rs 18,400' },
	{ name: 'Bilal', visits: 9, total: 'Rs 11,250' },
	{ name: 'Ayesha', visits: 7, total: 'Rs 8,900' }
];
export const themes = ['Warm gold', 'Fresh green', 'Clean white'];
export const pages = ['Home', 'Our products', 'About us', 'Contact'];
export const devices = [
	{ icon: 'screen', name: 'Windows computers' },
	{ icon: 'laptop', name: 'Macs' },
	{ icon: 'phone', name: 'Android phones and tablets' }
];

export const aiChat: [string, string][] = [
	['me', 'How did Saidu Road do compared with last Saturday?'],
	['bot', 'Up 12%. Sales were Rs 31,900 against Rs 28,480. Cooking oil and sugar sold fastest.'],
	['me', 'What should I reorder?'],
	['bot', 'Cooking oil and sugar are low. Fresh Dairy Co. has 12 items close to expiry, so check those first.']
];
export const aiPath: [string, string][] = [['You', 'people'], ['Assistant in your portal', 'chat'], ['Secure gateway', 'key'], ['Your shop’s data', 'store']];
export const aiRules = [
	'It only ever sees what you are allowed to see.',
	'It never reaches into your shop’s data directly. Every request goes through a secure gateway first.',
	'Other businesses can never appear in an answer.'
];

export const layers: { title: string; blurb: string; items: [string, string][] }[] = [
	{ title: 'At your counter', blurb: 'Fast, and never waiting on the internet.', items: [
		['Billing and returns', 'receipt'], ['Barcode scanning', 'tag'], ['Stock and expiry dates', 'box'],
		['Prices and offers', 'tag'], ['Customer credit', 'people'], ['Cash drawer and shifts', 'wallet'], ['Bookings and deposits', 'calendar']
	] },
	{ title: 'Behind the scenes', blurb: 'The numbers add themselves up.', items: [
		['Supplier orders and bills', 'truck'], ['Bills checked against deliveries', 'calc'], ['Expenses', 'calc'],
		['Money accounts', 'bank'], ['Matching your books', 'bank'], ['Reports and profit', 'trophy']
	] },
	{ title: 'Reaching your customers', blurb: 'Stay in touch, and let people find you.', items: [
		['WhatsApp messages', 'chat'], ['Order updates', 'bag'], ['Online storefront', 'globe'], ['Your portal, from any browser', 'screen'], ['Safe sign-in', 'key']
	] }
];

export const locks: { title: string; text: string; s: St }[] = [
	{ title: 'A code from your phone', text: 'Nobody gets in without it.', s: 'now' },
	{ title: 'Your business is sealed off', text: 'No other shop can ever see yours.', s: 'now' },
	{ title: 'Locks after wrong guesses', text: 'Too many tries and it waits before letting anyone try again.', s: 'now' },
	{ title: 'A record nobody can quietly change', text: 'Every important action is written down, and tampering shows.', s: 'now' },
	{ title: 'A personal PIN at the counter', text: 'Each person signs in as themselves.', s: 'now' },
	{ title: 'Only approved devices', text: 'A new device has to be approved before it can sell.', s: 'now' }
];

export const drills: [string, string, string][] = [
	['Pull-the-plug tests', 'Power is cut in the middle of a sale. The work must resume cleanly.', 'offline'],
	['Everyone-at-once tests', 'Many cashiers and phones touch the same item at the same moment.', 'people'],
	['Random-input tests', 'Thousands of odd, broken and surprising inputs thrown at every form.', 'calc'],
	['Speed limits', 'Every action has a time budget it must stay inside.', 'clock'],
	['Upgrade tests', 'Old shop data is carried safely into every new version.', 'box'],
	['Rush-hour rehearsals', 'Heavy-load runs, for busy days and sale seasons.', 'bars'],
	['Full-day walkthroughs', 'First sale to closing report, run start to finish.', 'calendar'],
	['Rule checks', 'The code itself is checked for risky shortcuts.', 'key']
];
