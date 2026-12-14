/** What the landing page says, in the words a shop uses. Sample numbers only. */

export const questions = [
	{ ask: 'What did I sell today?', answer: 'Watch one sale update the shop', href: '#hub' },
	{ ask: 'What is running out?', answer: 'See your shelves', href: '#stock' },
	{ ask: 'Where is my money?', answer: 'Cash, bank and wallet', href: '#money' },
	{ ask: 'Who ordered what?', answer: 'Follow every order', href: '#orders' },
	{ ask: 'Is my shop safe?', answer: 'Only you can open it', href: '#safe' },
	{ ask: 'I have a question', answer: 'Straight answers', href: '#faq' }
];

export const changes = [
	{ topic: 'Adding up the day', before: 'Count the notebook at night', after: 'The total is ready when you close' },
	{ topic: 'Running out', before: 'A customer asks, and the shelf is empty', after: 'You are warned while there is time to order' },
	{ topic: 'Supplier bills', before: 'Pay whatever the bill says', after: 'A bill that does not match the goods is flagged' },
	{ topic: 'Regular customers', before: 'You remember them, if you can', after: 'Their visits and spending are saved' },
	{ topic: 'No internet', before: 'Worry that sales will be lost', after: 'Keep selling, it catches up later' },
	{ topic: 'Away from the shop', before: 'Phone and ask how it is going', after: 'Look on your own phone' }
];

export const counterSteps = [
	{ icon: 'scan', title: 'Scan the item', text: 'Point the scanner at the barcode. The price fills itself in.' },
	{ icon: 'tag', title: 'Offers apply', text: 'The right price and discount are already set.' },
	{ icon: 'wallet', title: 'Take the money', text: 'Cash, card or mobile wallet. Each is recorded.' },
	{ icon: 'check', title: 'Done', text: 'Stock and totals update. Next customer, please.' }
];

export const restockSteps = [
	{ icon: 'receipt', title: 'You sell', text: 'The shelf count goes down.' },
	{ icon: 'bell', title: 'You are warned', text: 'Before the item runs out.' },
	{ icon: 'truck', title: 'You order', text: 'From your supplier.' },
	{ icon: 'box', title: 'Goods arrive', text: 'Count them in.' },
	{ icon: 'check', title: 'Bill is checked', text: 'Then you pay, and sell again.' }
];

export const dayMoney = { sales: 48250, suppliers: 28000, expenses: 4500 };

export const moneyLeft = ({ sales, suppliers, expenses }: typeof dayMoney) => sales - suppliers - expenses;

/** The sample receipt in the scroll story: when each line appears, and what it adds. */
const receiptLines: [at: number, amount: number][] = [[0.02, 360], [0.06, 420], [0.1, 120], [0.12, -50]];

/** Total of the lines on screen so far, so the sum is always right. */
export const runningTotal = (progress: number) =>
	receiptLines.filter(([at]) => progress >= at).reduce((sum, [, amount]) => sum + amount, 0);

const captions: [from: number, text: string][] = [
	[0, 'The cashier rings up the sale.'],
	[0.2, 'Stock goes down and the cash drawer goes up.'],
	[0.36, 'Today’s total and best sellers update.'],
	[0.46, 'Low on cooking oil: time to reorder.'],
	[0.56, 'The customer gets a receipt on WhatsApp.'],
	[0.8, 'Done. Nobody typed anything twice.']
];

export const captionAt = (progress: number) => captions.filter(([from]) => progress >= from).at(-1)![1];
