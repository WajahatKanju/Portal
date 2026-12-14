<script lang="ts">
	import { appPath } from '../../lib/paths';
	import StatusPill from '../../lib/ui/StatusPill.svelte';
	import { countup } from '../../lib/ui/countup';
	import { reveal } from '../../lib/ui/reveal';
	import { jelly } from '../../lib/ui/jelly';
	import '../../lib/ui/orbit.css';
	import { parallax } from '../../lib/ui/parallax';
	import { pinnedScroll } from '../../lib/ui/pinned-scroll';
	import { onMount } from 'svelte';
	import Supermarket from '../../lib/landing/Supermarket.svelte';
	import ProofWall from '../../lib/landing/ProofWall.svelte';
	import TrialShow from '../../lib/landing/TrialShow.svelte';
	import DayArc from '../../lib/landing/DayArc.svelte';
	import MoneyStreams from '../../lib/landing/MoneyStreams.svelte';
	import ShopsToPhone from '../../lib/landing/ShopsToPhone.svelte';
	import { captionAt, counterSteps, restockSteps, runningTotal } from '../../lib/landing/story';
	import QuestionMenu from '../../lib/landing/QuestionMenu.svelte';
	import OldWayNewWay from '../../lib/landing/OldWayNewWay.svelte';
	import StepFlow from '../../lib/landing/StepFlow.svelte';
	import MoneyFlow from '../../lib/landing/MoneyFlow.svelte';
	import OnlineShop from '../../lib/landing/OnlineShop.svelte';
	import JumpBar from '../../lib/landing/JumpBar.svelte';
	import Shield from '../../lib/landing/Shield.svelte';
	import CustomerApp from '../../lib/landing/CustomerApp.svelte';
	import TrustEngine from '../../lib/landing/TrustEngine.svelte';
	import WholeSystem from '../../lib/landing/WholeSystem.svelte';
	import CatchUp from '../../lib/landing/CatchUp.svelte';

	const stock = [
		{ name: 'Rice', pct: 82 },
		{ name: 'Cooking oil', pct: 14, low: true },
		{ name: 'Tea', pct: 56 },
		{ name: 'Sugar', pct: 9, low: true },
		{ name: 'Flour', pct: 68 }
	];
	const week = [
		{ d: 'Mon', v: 55 }, { d: 'Tue', v: 42 }, { d: 'Wed', v: 60 }, { d: 'Thu', v: 48 },
		{ d: 'Fri', v: 92 }, { d: 'Sat', v: 100, best: true }, { d: 'Sun', v: 70 }
	];
	const day = [
		{ time: '9:05 am', title: 'First sale of the day', text: 'Rs 850 rings up at the counter. You see it on your phone before your tea is cold.' },
		{ time: '11:30 am', title: 'Cooking oil is running low', text: 'You get a heads-up while there is still time to reorder.' },
		{ time: '2:15 pm', title: 'A customer orders for pickup', text: 'You tell them it is ready with one WhatsApp message.' },
		{ time: '9:00 pm', title: 'Shop closes', text: 'Today’s total is already added up. Nothing to count twice.' }
	];
	const roles = ['Owner', 'Manager', 'Cashier'];
	const perms: [string, number[]][] = [
		['Make sales', [1, 1, 1]],
		['See today’s sales', [1, 1, 0]],
		['Adjust stock', [1, 1, 0]],
		['Change prices', [1, 0, 0]],
		['Add or remove staff', [1, 0, 0]]
	];
	const steps = ['Received', 'Packing', 'Ready', 'Picked up'];
	const shops = [
		{ name: 'Main Bazaar Shop', sales: 'Rs 48,250', open: true },
		{ name: 'Saidu Road Branch', sales: 'Rs 31,900', open: true },
		{ name: 'Fruit Stall', sales: 'Closed for today', open: false }
	];
	const faqs = [
		['Can I run several counters and branches?', 'Yes. Counters in the same shop find each other automatically and stay in step, even with no internet. Branches in different places all report to the same portal.'],
		['What can I run it on?', 'Windows computers, Macs and Android devices. The same shop, the same numbers, on all of them.'],
		['Can I use more than one WhatsApp number?', 'Yes. You can link several numbers, for example one for each shop.'],
		['Do I have to change how I sell?', 'No. You keep using your billing counter (POS) exactly as you do now. Portal simply lets you look in on your shop from anywhere.'],
		['What if my shop’s internet goes down?', 'The shop keeps selling. When the internet is back, everything catches up on its own.'],
		['Can other people see my shop?', 'No. Only you can open it, and you prove it is you with a code from your phone. Other businesses can never see yours.'],
		['Is an online storefront required?', 'Not at all. It is an optional extra you can add later, if you ever want one.']
	];

	// ---- the full scale of the product, in everyday words ----
	type St = 'now' | 'rolling' | 'soon';
	const stText: Record<St, string> = { now: 'Ready now', rolling: 'Rolling out', soon: 'Coming soon' };
	const stTone = { now: 'ok', rolling: 'warn', soon: 'neutral' } as const;

	// Change a status here and every card on the page follows.
	const areas: { id: string; label: string; blurb: string; items: { icon: string; title: string; text: string; s: St }[] }[] = [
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
	let area = $state('sell');
	const current = $derived(areas.find((a) => a.id === area) ?? areas[0]);
	const readyCount = areas.flatMap((a) => a.items).filter((i) => i.s === 'now').length;

	const accounts = [
		{ name: 'Cash drawer', amount: 85400 },
		{ name: 'Bank account', amount: 412000 },
		{ name: 'Mobile wallet', amount: 23750 }
	];
	const paid = [
		{ how: 'Cash', pct: 58, k: 'a' },
		{ how: 'Card', pct: 27, k: 'b' },
		{ how: 'Mobile wallet', pct: 15, k: 'c' }
	];
	const expenses = [['Shop rent', 'Rs 45,000'], ['Electricity', 'Rs 6,500'], ['Salaries', 'Rs 60,000']];
	const suppliers = [
		{ name: 'Fresh Dairy Co.', note: '12 items expiring soon', warn: true },
		{ name: 'Sweet Foods', note: 'Your best seller', warn: false },
		{ name: 'City Wholesale', note: 'Always on time', warn: false }
	];
	const regulars = [
		{ name: 'Sana', visits: 14, total: 'Rs 18,400' },
		{ name: 'Bilal', visits: 9, total: 'Rs 11,250' },
		{ name: 'Ayesha', visits: 7, total: 'Rs 8,900' }
	];
	const themes = ['Warm gold', 'Fresh green', 'Clean white'];
	const pages = ['Home', 'Our products', 'About us', 'Contact'];
	const devices = [
		{ icon: 'screen', name: 'Windows computers' },
		{ icon: 'laptop', name: 'Macs' },
		{ icon: 'phone', name: 'Android phones and tablets' }
	];
	/** Line icons on a 24 by 24 grid. */
	const icons: Record<string, string> = {
		receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6',
		bag: 'M5 8h14l-1 13H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
		tag: 'M3 12V4h8l10 10-8 8L3 12Zm5-4h.01',
		people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 7M18 15a6 6 0 0 1 4 6',
		box: 'M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0l9 4 9-4M12 11v10',
		bars: 'M5 21V11M12 21V4M19 21v-7',
		truck: 'M2 6h11v11H2V6Zm11 4h5l3 3v4h-8M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
		clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2',
		wallet: 'M3 7h16a2 2 0 0 1 2 2v10H3V5h13M16 14h.01',
		card: 'M2 6h20v12H2V6Zm0 4h20M6 15h4',
		calc: 'M5 3h14v18H5V3Zm3 4h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',
		bank: 'M3 9l9-6 9 6H3Zm3 3v6m6-6v6m6-6v6M3 21h18',
		moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z',
		trophy: 'M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4a4 4 0 0 0 4 4m8-4h4a4 4 0 0 1-4 4m-4 4v4m-4 3h8',
		calendar: 'M4 5h16v16H4V5Zm0 5h16M8 3v4m8-4v4',
		chat: 'M4 4h16v12H9l-5 4V4Zm4 5h8m-8 3h5',
		phone: 'M7 2h10v20H7V2Zm4 17h2',
		globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18',
		pin: 'M12 22s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12Zm0-10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
		store: 'M4 10v11h16V10M3 10l2-6h14l2 6H3Zm7 11v-6h4v6',
		offline: 'M3 3l18 18M8 8a7 7 0 0 0-2 11h11m2-2a4 4 0 0 0-1-7 6 6 0 0 0-8-5',
		screen: 'M3 4h18v12H3V4Zm6 17h6m-3-5v5',
		laptop: 'M5 5h14v11H5V5ZM2 19h20',
		key: 'M15 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM11 13l-8 8m4-4 3 3'
	};


	/* landing-v4: eventual-consistency simulation + scroll story */
	type XY = [number, number];
	const CYCLE = 22;
	const DOWN = [4, 13]; // Branch A has no internet from 4s to 13s
	const LAN = 0.45, WAN = 0.9, PH = 0.6;
	const holders = ['a1', 'a2', 'a3', 'b1', 'b2', 'cloud', 'phone'];
	const sales: { id: number; t: number; at: string; amt: number; last?: boolean }[] = [
		{ id: 0, t: 1.0, at: 'b1', amt: 640 },
		{ id: 1, t: 2.4, at: 'a2', amt: 850 },
		{ id: 2, t: 5.0, at: 'a1', amt: 1200 },
		{ id: 3, t: 6.4, at: 'a3', amt: 320 },
		{ id: 4, t: 7.6, at: 'b2', amt: 450 },
		{ id: 5, t: 9.0, at: 'a2', amt: 780 },
		{ id: 6, t: 10.6, at: 'b1', amt: 275 },
		{ id: 7, t: 11.2, at: 'a1', amt: 420, last: true }, // the last bottle, sold twice
		{ id: 8, t: 11.3, at: 'a3', amt: 420, last: true }
	];
	const brOf = (id: string) => (id[0] === 'b' ? 'B' : 'A');
	const kidsOf = (br: string) => holders.filter((h) => h.length === 2 && h[0] === br.toLowerCase());
	// If the branch's internet is down when a message wants to leave, it waits and leaves when the internet is back.
	const hold = (br: string, t: number, n: number) => (br === 'A' && t >= DOWN[0] && t < DOWN[1] ? DOWN[1] + n * 0.18 : t);

	type Seg = { from: string; to: string; t0: number; t1: number };
	const routes: Seg[][] = sales.map((s) => {
		const X = brOf(s.at), Y = X === 'A' ? 'B' : 'A';
		const hx = 'hub' + X, hy = 'hub' + Y;
		const g: Seg[] = [];
		const h1 = s.t + LAN;
		g.push({ from: s.at, to: hx, t0: s.t, t1: h1 });
		kidsOf(X).filter((k) => k !== s.at).forEach((k) => g.push({ from: hx, to: k, t0: h1, t1: h1 + LAN }));
		const u0 = hold(X, h1, s.id);
		g.push({ from: hx, to: 'cloud', t0: u0, t1: u0 + WAN });
		g.push({ from: 'cloud', to: 'phone', t0: u0 + WAN, t1: u0 + WAN + PH });
		const d0 = hold(Y, u0 + WAN, s.id);
		g.push({ from: 'cloud', to: hy, t0: d0, t1: d0 + WAN });
		kidsOf(Y).forEach((k) => g.push({ from: hy, to: k, t0: d0 + WAN, t1: d0 + WAN + LAN }));
		return g;
	});
	// When does each place learn about each sale?
	const knowAt: Record<string, number>[] = routes.map((g, i) => {
		const m: Record<string, number> = { [sales[i].at]: sales[i].t };
		g.forEach((x) => { if (holders.includes(x.to)) m[x.to] = x.t1; });
		return m;
	});
	const agree = (t: number) => {
		const occ = sales.filter((s) => s.t <= t);
		if (!occ.length) return 100;
		let n = 0;
		occ.forEach((s) => holders.forEach((h) => { if (knowAt[s.id][h] <= t) n++; }));
		return Math.round((100 * n) / (occ.length * holders.length));
	};
	const series = Array.from({ length: Math.round(CYCLE / 0.25) + 1 }, (_, k) => ({ t: k * 0.25, v: agree(k * 0.25) }));
	const flagAt = Math.max(knowAt[7].a3, knowAt[8].a1);
	const caps: [number, string][] = [
		[0, 'Every counter is online. A sale shows up everywhere within a second.'],
		[4, 'Branch A loses the internet. Its counters keep selling and keep talking to each other.'],
		[11.2, 'Two counters sell the last bottle at the same moment.'],
		[flagAt, 'Both sales are kept. The shortage is flagged for the owner.'],
		[13, 'The internet is back. Branch A sends everything it saved.'],
		[16.8, 'Every counter, branch and phone agrees again. Nothing was lost.']
	];
	const POS: { land: Record<string, XY>; port: Record<string, XY> } = {
		land: { a1: [70, 170], a2: [70, 300], a3: [70, 430], hubA: [230, 300], b1: [930, 220], b2: [930, 380], hubB: [770, 300], cloud: [500, 95], phone: [500, 265] },
		port: { a1: [35, 390], a2: [100, 390], a3: [165, 390], hubA: [100, 270], b1: [255, 390], b2: [345, 390], hubB: [300, 270], cloud: [200, 60], phone: [200, 170] }
	};
	const kind: Record<string, string> = { a1: 'screen', a2: 'screen', a3: 'screen', b1: 'screen', b2: 'screen', cloud: 'globe', phone: 'phone' };
	const lans: [string, string][] = [['a1', 'hubA'], ['a2', 'hubA'], ['a3', 'hubA'], ['b1', 'hubB'], ['b2', 'hubB']];
	const sx = (t: number) => 16 + (t / CYCLE) * 568;
	const sy = (v: number) => 128 - ((Math.max(v, 40) - 40) / 60) * 100;
	const col = (i: number) => (brOf(sales[i].at) === 'B' ? 'var(--text)' : 'var(--primary)');

	let tm = $state(CYCLE - 2.5); // the finished, agreed picture is the default (no JS, reduced motion)
	let portrait = $state(false);
	let simEl: HTMLElement | undefined = $state();
	const pos = $derived(portrait ? POS.port : POS.land);
	const VB = $derived(portrait ? [400, 480] : [1000, 540]);
	const downA = $derived(tm >= DOWN[0] && tm < DOWN[1]);
	const flagOn = $derived(tm >= flagAt && tm < CYCLE - 0.5);
	const cap = $derived(caps.filter((c) => tm >= c[0]).pop()?.[1] ?? '');
	const agreeNow = $derived(agree(tm));
	const phoneNow = $derived(sales.filter((s) => knowAt[s.id].phone <= tm).reduce((a, s) => a + s.amt, 0));
	const realNow = $derived(sales.filter((s) => s.t <= tm).reduce((a, s) => a + s.amt, 0));
	const zone = (ids: string[]) => {
		const xs = ids.map((i) => pos[i][0]), ys = ids.map((i) => pos[i][1]);
		const px = portrait ? 38 : 56;
		const x = Math.min(...xs) - px, y = Math.min(...ys) - 54;
		return { x, y, w: Math.max(...xs) + px - x, h: Math.max(...ys) + 84 - y };
	};
	const zA = $derived(zone(['a1', 'a2', 'a3', 'hubA']));
	const zB = $derived(zone(['b1', 'b2', 'hubB']));
	const pts = $derived(series.filter((s) => s.t <= tm));
	const lineD = $derived(pts.map((s, k) => `${k ? 'L' : 'M'}${sx(s.t).toFixed(1)} ${sy(s.v).toFixed(1)}`).join(' '));
	const areaD = $derived(pts.length ? `${lineD} L${sx(pts[pts.length - 1].t).toFixed(1)} 128 L16 128 Z` : '');

	const frame = $derived.by(() => {
		const t = tm;
		const pk: { k: string; x: number; y: number; c: string }[] = [];
		const stack: Record<string, number> = {};
		routes.forEach((g, i) => {
			if (sales[i].t > t) return;
			g.forEach((sg, j) => {
				const a = pos[sg.from], b = pos[sg.to];
				if (t >= sg.t0 && t < sg.t1) {
					const f = (t - sg.t0) / (sg.t1 - sg.t0);
					pk.push({ k: `${i}-${j}`, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, c: col(i) });
					return;
				}
				// waiting at a gateway because the link is down: stacked up beside it
				const arrived = g.find((x) => x.to === sg.from);
				if (arrived && t >= arrived.t1 && t < sg.t0 - 0.001) {
					const n = (stack[sg.from] = (stack[sg.from] ?? 0) + 1) - 1;
					pk.push({ k: `${i}-${j}`, x: a[0] - 14 + (n % 5) * 7, y: a[1] - 34 - Math.floor(n / 5) * 7, c: col(i) });
				}
			});
		});
		const bursts = sales.filter((s) => t >= s.t && t < s.t + 1.6).map((s) => ({ id: s.id, x: pos[s.at][0], y: pos[s.at][1], q: (t - s.t) / 1.6, amt: s.amt }));
		const occ = sales.filter((s) => s.t <= t);
		const nodes = holders.map((h) => ({
			id: h, x: pos[h][0], y: pos[h][1],
			fresh: occ.every((s) => knowAt[s.id][h] <= t),
			dots: occ.map((s) => ({ i: s.id, ok: knowAt[s.id][h] <= t }))
		}));
		return { pk, bursts, nodes };
	});

	onMount(() => {
		const mq = matchMedia('(min-width: 640px)');
		const setLayout = () => (portrait = !mq.matches);
		setLayout();
		mq.addEventListener('change', setLayout);
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let raf = 0, last = 0, on = false;
		const loop = (ts: number) => {
			if (!on) return;
			tm = (tm + (last ? Math.min(0.1, (ts - last) / 1000) : 0)) % CYCLE;
			last = ts;
			raf = requestAnimationFrame(loop);
		};
		const io = new IntersectionObserver(([en]) => {
			if (reduce) return;
			if (en.isIntersecting && !on) { on = true; if (tm > CYCLE - 3) tm = 0; last = 0; raf = requestAnimationFrame(loop); }
			else if (!en.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
		}, { threshold: 0.25 });
		if (simEl) io.observe(simEl);
		return () => { io.disconnect(); mq.removeEventListener('change', setLayout); cancelAnimationFrame(raf); };
	});

	// ---- One sale reaches the whole shop: driven by scroll ----
	const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
	const ez = (x: number) => 1 - Math.pow(1 - x, 3);
	const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
	let p = $state(1); // the finished picture is the default
	let live = $state(false);
	let railEl: HTMLElement | undefined = $state();
	let stickEl: HTMLElement | undefined = $state();
	const e = (a: number, b: number) => ez(clamp01((p - a) / (b - a)));
	const on = (a: number, b: number) => p > a && p < b + 0.05;
	const dim = (a: number, b: number) => 0.72 + 0.28 * e(a, b);

	const rcpt: [string, number, number][] = [['Rice 2 kg', 360, 0.02], ['Cooking oil 1 L', 420, 0.06], ['Tea 250 g', 120, 0.1]];
	const shelf = [{ n: 'Rice', a: 82, b: 74 }, { n: 'Cooking oil', a: 26, b: 9 }, { n: 'Tea', a: 56, b: 50 }];
	const rank = [{ n: 'Rice', a: 64, b: 64 }, { n: 'Cooking oil', a: 52, b: 78 }, { n: 'Tea', a: 38, b: 38 }];
	const daybars = [48, 55, 42, 60, 52, 66];
	const wires: [string, number, number][] = [
		['M385 240 C 300 240 300 130 242 130', 0.2, 0.32],
		['M130 206 L 130 254', 0.36, 0.46],
		['M385 400 C 300 400 300 520 242 520', 0.3, 0.42],
		['M615 240 C 700 240 700 130 758 130', 0.2, 0.3],
		['M615 320 C 680 320 700 330 758 330', 0.26, 0.36],
		['M615 400 C 700 400 700 520 758 520', 0.36, 0.48],
		['M500 452 L 500 508', 0.56, 0.64]
	];
	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		live = true;
		const wide = matchMedia('(min-width: 880px)');
		let raf = 0;
		const calc = () => {
			raf = 0;
			if (!railEl || !stickEl) return;
			if (wide.matches) {
				const rail = railEl.getBoundingClientRect();
				const pinned = pinnedScroll({
					railTop: rail.top,
					railHeight: rail.height,
					stageHeight: stickEl.offsetHeight,
					viewportHeight: innerHeight
				});
				stickEl.style.top = `${pinned.top}px`;
				p = pinned.progress;
			} else {
				const s = stickEl.getBoundingClientRect();
				p = clamp01((innerHeight * 0.92 - s.top) / (s.height * 0.95));
			}
		};
		const kick = () => { if (!raf) raf = requestAnimationFrame(calc); };
		addEventListener('scroll', kick, { passive: true });
		addEventListener('resize', kick);
		calc();
		return () => { removeEventListener('scroll', kick); removeEventListener('resize', kick); cancelAnimationFrame(raf); };
	});

	/* landing-v3: network + assistant data */
	const aiChat: [string, string][] = [
		['me', 'How did Saidu Road do compared with last Saturday?'],
		['bot', 'Up 12%. Sales were Rs 31,900 against Rs 28,480. Cooking oil and sugar sold fastest.'],
		['me', 'What should I reorder?'],
		['bot', 'Cooking oil and sugar are low. Fresh Dairy Co. has 12 items close to expiry, so check those first.']
	];
	const aiPath = [['You', 'people'], ['Assistant in your portal', 'chat'], ['Secure gateway', 'key'], ['Your shop’s data', 'store']];
	const aiRules = [
		'It only ever sees what you are allowed to see.',
		'It never reaches into your shop’s data directly. Every request goes through a secure gateway first.',
		'Other businesses can never appear in an answer.'
	];

	// ---- The platform in three layers ----
	const layers: { title: string; blurb: string; items: [string, string][] }[] = [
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
	const tally = (['now', 'rolling', 'soon'] as St[]).map((k) => ({ k, n: areas.flatMap((a) => a.items).filter((i) => i.s === k).length }));
	const totalCaps = tally.reduce((t, x) => t + x.n, 0);

	// ---- Security layers. Change a status here and its pill follows. ----
	const locks: { title: string; text: string; s: St }[] = [
		{ title: 'A code from your phone', text: 'Nobody gets in without it.', s: 'now' },
		{ title: 'Your business is sealed off', text: 'No other shop can ever see yours.', s: 'now' },
		{ title: 'Locks after wrong guesses', text: 'Too many tries and it waits before letting anyone try again.', s: 'now' },
		{ title: 'A record nobody can quietly change', text: 'Every important action is written down, and tampering shows.', s: 'now' },
		{ title: 'A personal PIN at the counter', text: 'Each person signs in as themselves.', s: 'now' },
		{ title: 'Only approved devices', text: 'A new device has to be approved before it can sell.', s: 'now' }
	];

	const drills = [
		['Pull-the-plug tests', 'Power is cut in the middle of a sale. The work must resume cleanly.', 'offline'],
		['Everyone-at-once tests', 'Many cashiers and phones touch the same item at the same moment.', 'people'],
		['Random-input tests', 'Thousands of odd, broken and surprising inputs thrown at every form.', 'calc'],
		['Speed limits', 'Every action has a time budget it must stay inside.', 'clock'],
		['Upgrade tests', 'Old shop data is carried safely into every new version.', 'box'],
		['Rush-hour rehearsals', 'Heavy-load runs, for busy days and sale seasons.', 'bars'],
		['Full-day walkthroughs', 'First sale to closing report, run start to finish.', 'calendar'],
		['Rule checks', 'The code itself is checked for risky shortcuts.', 'key']
	];

	const views = [
		{
			id: 'sales', name: 'Sales', label: 'Sales today, Main Bazaar Shop', total: 48250, prefix: 'Rs ',
			bars: week.map((w) => ({ label: w.d, pct: w.v })),
			rows: shops.map((s) => [s.name, s.sales])
		},
		{
			id: 'stock', name: 'Stock', label: 'Products running low', total: stock.filter((s) => s.low).length, prefix: '',
			bars: stock.map((s) => ({ label: s.name, pct: s.pct })),
			rows: stock.filter((s) => s.low).map((s) => [s.name, 'Reorder soon']).concat([['Rice', 'Well stocked']])
		},
		{
			id: 'money', name: 'Money', label: 'Money on hand', total: accounts.reduce((sum, a) => sum + a.amount, 0), prefix: 'Rs ',
			bars: paid.map((p) => ({ label: p.how, pct: p.pct })),
			rows: accounts.map((a) => [a.name, `Rs ${a.amount.toLocaleString('en-US')}`])
		}
	];
	let viewId = $state('sales');
	const view = $derived(views.find((v) => v.id === viewId) ?? views[0]);
</script>

<svelte:head><title>Portal · Your whole shop, in your pocket</title></svelte:head>

{#snippet icon(name: string)}
	<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={icons[name]} /></svg>
{/snippet}

{#snippet heading(id: string, title: string, lead: string, status?: St)}
	<div class="head" use:reveal>
		{#if status}<StatusPill tone={stTone[status]}>{stText[status]}</StatusPill>{/if}
		<h2 {id} use:jelly>{title}</h2>
		<p>{lead}</p>
	</div>
{/snippet}

<div class="land">
	<JumpBar />
	<div class="scrollbar" aria-hidden="true"></div>
	<section class="band hero">
		<h1 class="fx jelly-hold" use:jelly={{ intro: true }} use:parallax={{ speed: 0.03, page: true }}>Your whole shop,<br /><em>in your pocket.</em></h1>
		<p class="lead enter fx" style="--i: 1" use:parallax={{ speed: 0.05, page: true }}>
			See today’s sales, what is running low and who ordered what, from your phone, wherever you are.
			No spreadsheets. No adding up at night.
		</p>
		<div class="actions enter fx" style="--i: 2" use:parallax={{ speed: 0.07, page: true }}>
			<a class="btn primary pill" href={appPath('/register')}>Create your account</a>
			<a class="btn pill" href={appPath('/login')}>Sign in</a>
		</div>
		<p class="note enter fx" style="--i: 3" use:parallax={{ speed: 0.08, page: true }}>Runs on Windows, Mac and Android, and keeps working even without internet.</p>

		<div class="device enter fx" style="--i: 4" use:parallax={{ speed: 0.09, page: true }}>
			<div class="screen">
				<div class="switch" role="group" aria-label="Preview of your dashboard">
					{#each views as v (v.id)}
						<button type="button" aria-pressed={viewId === v.id} onclick={() => (viewId = v.id)}>{v.name}</button>
					{/each}
				</div>
				<span class="caption">{view.label}</span>
				<strong class="total">{view.prefix}{view.total.toLocaleString('en-US')}</strong>
				<div class="chart" aria-hidden="true">
					{#each view.bars as bar, n (n)}
						<div><i style="height: {bar.pct}%"></i><span>{bar.label}</span></div>
					{/each}
				</div>
				<dl class="tiles">
					{#each view.rows as [name, value] (name)}
						<div><dt>{name}</dt><dd>{value}</dd></div>
					{/each}
				</dl>
			</div>
		</div>
		<p class="note fx" use:parallax={{ speed: 0.09, page: true }}>Sample numbers for illustration</p>
	</section>

	<section class="band alt" aria-labelledby="market">
		{@render heading('market', 'Big enough for a supermarket', 'Many counters, long queues, thousands of orders. Partner with us.')}
		<Supermarket />
	</section>

	<section class="band" aria-labelledby="start">
		{@render heading('start', 'What do you want to know?', 'Tap a question to go straight to the answer.')}
		<QuestionMenu />
	</section>

	<section class="band alt" aria-labelledby="hub">
		{@render heading('hub', 'One system for your whole business', 'Scroll, and watch a single sale reach every part of your shop.')}
		<div class="wrap rail" class:live bind:this={railEl}>
			<div class="stick" bind:this={stickEl}>
				<p class="sr-only">One Rs 850 sale is rung up. Stock goes down, the cash drawer goes up, the customer’s history grows, best sellers and today’s total update, a supplier reorder is suggested and a WhatsApp receipt is sent. Nothing is typed twice.</p>
				<div class="rb" aria-hidden="true">
					{#snippet okb(b: number)}<i class="okb" style="opacity: {e(b, b + 0.03)}">✓</i>{/snippet}
					<p class="cue" style="opacity: {1 - e(0, 0.05)}">Scroll ↓</p>

					<svg class="wires" viewBox="0 0 1000 640">
						{#each wires as [d, a, b] (d)}
							{@const t = e(a, b)}
							<path class="wire0" {d} />
							<path class="wire1" {d} pathLength="1" style="stroke-dashoffset: {1 - t}" />
							<circle class="spark" r="6" style="offset-path: path('{d}'); offset-distance: {t * 100}%; opacity: {t > 0 && t < 1 ? 1 : 0}" />
						{/each}
					</svg>

					<div class="w receipt" class:hot={on(0, 0.18)} style="--x: 500; --y: 320">
						<header><span>Counter 2</span><b>Sale</b></header>
						<ul>
							{#each rcpt as [name, v, a] (name)}
								<li style="opacity: {e(a, a + 0.03)}; translate: 0 {(1 - e(a, a + 0.03)) * 8}px"><span>{name}</span><b>{v}</b></li>
							{/each}
							<li class="offer" style="opacity: {e(0.12, 0.15)}"><span>Offer applied</span><b>−50</b></li>
						</ul>
						<div class="tot"><span>Total</span><strong>Rs {fmt(runningTotal(p))}</strong></div>
						<i class="stamp" style="opacity: {e(0.17, 0.19)}; scale: {1.5 - 0.5 * e(0.17, 0.19)}">PAID</i>
					</div>

					<div class="w" class:hot={on(0.2, 0.34)} style="--x: 130; --y: 130; opacity: {dim(0.2, 0.34)}">
						<h4>{@render icon('bars')}Stock</h4>
						{#each shelf as s (s.n)}
							{@const v = s.a - (s.a - s.b) * e(0.22, 0.34)}
							<div class="row2"><span>{s.n}</span><div class="track"><i class:low={v < 14} style="width: {v}%"></i></div></div>
						{/each}
						{@render okb(0.34)}
					</div>

					<div class="w" class:hot={on(0.38, 0.56)} style="--x: 130; --y: 330; opacity: {dim(0.38, 0.5)}">
						<h4>{@render icon('truck')}Supplier</h4>
						<p class="sug" style="opacity: {e(0.4, 0.46)}"><b>Reorder: cooking oil</b><small>Drafted for you</small></p>
						<div class="road2"><span style="left: {e(0.46, 0.62) * 78}%">{@render icon('truck')}</span></div>
						{@render okb(0.58)}
					</div>

					<div class="w" class:hot={on(0.3, 0.44)} style="--x: 130; --y: 520; opacity: {dim(0.3, 0.44)}">
						<h4>{@render icon('trophy')}Best sellers</h4>
						{#each rank as r (r.n)}
							<div class="row2"><span>{r.n}</span><div class="track"><i style="width: {r.a + (r.b - r.a) * e(0.32, 0.44)}%"></i></div></div>
						{/each}
						{@render okb(0.44)}
					</div>

					<div class="w" class:hot={on(0.2, 0.32)} style="--x: 870; --y: 130; opacity: {dim(0.2, 0.32)}">
						<h4>{@render icon('wallet')}Cash drawer</h4>
						<strong class="big">Rs {fmt(85400 + 850 * e(0.22, 0.32))}</strong>
						<span class="coin" style="opacity: {e(0.2, 0.24) * (1 - e(0.3, 0.34))}; translate: 0 {(e(0.22, 0.3) - 1) * 22}px">+850</span>
						{@render okb(0.32)}
					</div>

					<div class="w" class:hot={on(0.26, 0.38)} style="--x: 870; --y: 330; opacity: {dim(0.26, 0.38)}">
						<h4>{@render icon('people')}Customer</h4>
						<div class="who"><i>S</i><span><b>Sana</b><small>{Math.round(14 + e(0.28, 0.36))} visits</small></span></div>
						<strong class="mid">Rs {fmt(18400 + 850 * e(0.28, 0.38))}</strong>
						{@render okb(0.38)}
					</div>

					<div class="w" class:hot={on(0.36, 0.5)} style="--x: 870; --y: 520; opacity: {dim(0.36, 0.5)}">
						<h4>{@render icon('calendar')}Today</h4>
						<strong class="big">Rs {fmt(47400 + 850 * e(0.38, 0.5))}</strong>
						<div class="mini">
							{#each daybars as h, k (k)}<i style="height: {h}%"></i>{/each}
							<i class="today" style="height: {58 + 20 * e(0.38, 0.5)}%"></i>
						</div>
						{@render okb(0.5)}
					</div>

					<div class="w wa" class:hot={on(0.56, 0.74)} style="--x: 500; --y: 560; opacity: {dim(0.56, 0.66)}">
						<h4>{@render icon('chat')}WhatsApp</h4>
						<div class="chatrow">
							<span class="typing" style="opacity: {e(0.56, 0.6) * (1 - e(0.63, 0.65))}"><i></i><i></i><i></i></span>
							<p class="bub" style="opacity: {e(0.64, 0.68)}; translate: 0 {(1 - e(0.64, 0.68)) * 8}px">Thanks Sana! Your receipt: Rs 850. <b class="ticks" class:blue={p > 0.76}>✓✓</b></p>
						</div>
						{@render okb(0.76)}
					</div>
				</div>
				<p class="storycap" aria-hidden="true">{captionAt(p)}</p>
				<div class="prog" aria-hidden="true"><i style="width: {p * 100}%"></i></div>
			</div>
		</div>
		<div class="wrap hub2">
			<div class="facts" use:reveal>
				<p><strong use:countup={{ to: readyCount }}>{readyCount}</strong><span>tools ready for your shop today</span></p>
				<p><strong>Any</strong><span>number of counters and branches, always in step</span></p>
				<p><strong use:countup={{ to: 3 }}>3</strong><span>kinds of devices: Windows, Mac and Android</span></p>
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="change">
		{@render heading('change', 'Less notebook. Less guessing.', 'What changes in your shop, in plain words.')}
		<OldWayNewWay />
	</section>

	<section class="band" aria-labelledby="day">
		{@render heading('day', 'A day in your shop', 'Here is how Portal looks after you from opening to closing.')}
		<DayArc />
		<ol class="wrap four">
			{#each day as item, n (item.time)}
				<li class="tile" use:reveal style="--i: {n}">
					<span class="when">{item.time}</span>
					<h3>{item.title}</h3>
					<p class="muted">{item.text}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section class="band" aria-labelledby="counter">
		{@render heading('counter', 'Easy for your cashier', 'Four steps from the shelf to the next customer.')}
		<StepFlow steps={counterSteps} note="Fast enough for a long queue." />
	</section>

	<section class="band alt" aria-labelledby="offline">
		{@render heading('offline', 'Many counters. Many branches. Always in step.', 'Watch what happens when a branch loses the internet. It keeps selling, its counters keep talking, and everything settles on its own once the connection returns.', 'now')}
		<CatchUp />
		<div class="wrap tile sim" bind:this={simEl} use:reveal>
			<p class="sr-only">Counters in the same shop find each other automatically, so they keep sharing sales even with no internet. When the internet returns, every branch and your phone catch up on their own, and if two counters sell the last item at once, both sales are kept and the shortage is flagged. Nothing is lost.</p>
			<div class="simtop" aria-hidden="true">
				<p class="scap">{cap}</p>
				<span class="badge" class:ok={agreeNow === 100}>In step <b>{agreeNow}%</b></span>
			</div>

			<svg class="mesh" viewBox="0 0 {VB[0]} {VB[1]}" aria-hidden="true">
				<rect class="zone" x={zA.x} y={zA.y} width={zA.w} height={zA.h} rx="28" />
				<text class="zl" x={zA.x + 16} y={zA.y + 24}>Branch A</text>
				<rect class="zone" x={zB.x} y={zB.y} width={zB.w} height={zB.h} rx="28" />
				<text class="zl" x={zB.x + 16} y={zB.y + 24}>Branch B</text>

				{#each lans as [a, b] (a)}
					<line class="lk" x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} />
				{/each}
				<line class="lk wan" class:cut={downA} x1={pos.hubA[0]} y1={pos.hubA[1]} x2={pos.cloud[0]} y2={pos.cloud[1]} />
				<line class="lk wan" x1={pos.hubB[0]} y1={pos.hubB[1]} x2={pos.cloud[0]} y2={pos.cloud[1]} />
				<line class="lk" x1={pos.cloud[0]} y1={pos.cloud[1]} x2={pos.phone[0]} y2={pos.phone[1]} />
				{#if downA}
					<g transform="translate({(pos.hubA[0] + pos.cloud[0]) / 2} {(pos.hubA[1] + pos.cloud[1]) / 2})">
						<circle class="xbg" r="13" /><text class="xt" y="5" text-anchor="middle">✕</text>
					</g>
				{/if}

				<circle class="pulse" cx={pos.hubA[0]} cy={pos.hubA[1]} r="9" />
				<circle class="pulse p2" cx={pos.hubB[0]} cy={pos.hubB[1]} r="9" />
				<circle class="hubdot" cx={pos.hubA[0]} cy={pos.hubA[1]} r="9" />
				<circle class="hubdot" cx={pos.hubB[0]} cy={pos.hubB[1]} r="9" />

				<text class="nl" x={pos.cloud[0] + 38} y={pos.cloud[1] + 5}>Your portal</text>
				<text class="nl" x={pos.phone[0] + 38} y={pos.phone[1] + 5}>Your phone</text>

				{#each frame.nodes as n (n.id)}
					<g class="nd" class:fresh={n.fresh}>
						<circle class="nc" cx={n.x} cy={n.y} r="25" />
						<g transform="translate({n.x - 13} {n.y - 13}) scale(1.08)"><path class="ic" d={icons[kind[n.id]]} /></g>
						{#each n.dots as d (d.i)}
							<circle class="dt" class:miss={!d.ok} cx={n.x - 8 + (d.i % 3) * 8} cy={n.y + 40 + Math.floor(d.i / 3) * 8} r="3" />
						{/each}
					</g>
				{/each}

				{#each frame.bursts as b (b.id)}
					<circle class="burst" cx={b.x} cy={b.y} r={25 + b.q * 26} style="opacity: {0.6 * (1 - b.q)}" />
					<text class="plus" x={b.x} y={b.y - 40 - b.q * 14} text-anchor="middle" style="opacity: {1 - b.q * b.q}">+Rs {fmt(b.amt)}</text>
				{/each}

				{#each frame.pk as k (k.k)}
					<circle class="pk" cx={k.x} cy={k.y} r="5.5" style="fill: {k.c}" />
				{/each}

				{#if flagOn}
					<g transform="translate({pos.hubA[0]} {pos.hubA[1] + 34})">
						<rect class="flag" x="-62" y="-14" width="124" height="28" rx="14" /><text class="flt" y="5" text-anchor="middle">! Flagged for review</text>
					</g>
				{/if}
			</svg>

			<div class="simrow" aria-hidden="true">
				<svg class="chart2" viewBox="0 0 600 160">
					<rect class="outage" x={sx(DOWN[0])} y="14" width={sx(DOWN[1]) - sx(DOWN[0])} height="114" rx="8" />
					<text class="ol" x={(sx(DOWN[0]) + sx(DOWN[1])) / 2} y="30" text-anchor="middle">Branch A offline</text>
					<line class="base" x1="16" y1={sy(100)} x2="584" y2={sy(100)} />
					<text class="al" x="584" y={sy(100) - 6} text-anchor="end">Everyone agrees</text>
					<path class="area" d={areaD} />
					<path class="ln" d={lineD} />
					<line class="axis" x1="16" y1="128" x2="584" y2="128" />
					<circle class="cur" cx={sx(tm)} cy={sy(agreeNow)} r="5" />
					<text class="al" x="16" y="150">How closely everyone agrees, over time</text>
				</svg>
				<div class="reads">
					<p><small>Your phone shows</small><strong>Rs {fmt(phoneNow)}</strong></p>
					<p><small>Actually sold</small><strong>Rs {fmt(realNow)}</strong></p>
					<p class="gap" class:ok={phoneNow === realNow}>{phoneNow === realNow ? '✓ They match' : 'Catching up…'}</p>
				</div>
			</div>
			<ul class="lgd" aria-hidden="true">
				<li><i class="lg"></i>Knows about a sale</li>
				<li><i class="lg miss"></i>Hasn’t heard yet</li>
				<li><i class="lg pk2"></i>A sale on its way</li>
			</ul>
		</div>
	</section>

	<section class="band" aria-labelledby="all">
		{@render heading('all', 'Everything your shop needs', 'Three layers that work as one, and an honest list of what you can use today.')}
		<WholeSystem />
		<div class="wrap layers" use:reveal>
			{#each layers as L, li (L.title)}
				<div class="layer">
					<div class="lh"><span class="num">{li + 1}</span><div><h3>{L.title}</h3><p class="muted">{L.blurb}</p></div></div>
					<ul class="chips">
						{#each L.items as it (it[0])}<li>{@render icon(it[1])}<span>{it[0]}</span></li>{/each}
					</ul>
				</div>
				{#if li < layers.length - 1}<div class="drip" aria-hidden="true"></div>{/if}
			{/each}
		</div>
		<div class="wrap meter-wrap" use:reveal>
			<div class="meter" role="img" aria-label="{tally[0].n} tools ready now, {tally[1].n} rolling out, {tally[2].n} coming soon">
				{#each tally as t (t.k)}<i class={t.k} style="width: {(t.n / totalCaps) * 100}%"></i>{/each}
			</div>
			<ul class="legend">
				{#each tally as t (t.k)}<li><i class="dot {t.k}"></i><b>{t.n}</b>&nbsp;{stText[t.k]}</li>{/each}
			</ul>
		</div>
		<div class="wrap explorer" use:reveal>
			<div class="tabs" role="tablist" aria-label="Areas of your shop">
				{#each areas as a (a.id)}
					<button type="button" role="tab" aria-selected={area === a.id} class:on={area === a.id} onclick={() => (area = a.id)}>{a.label}</button>
				{/each}
			</div>
			<div class="panel" role="tabpanel">
				<p class="muted">{current.blurb}</p>
				<ul class="caps">
					{#each current.items as item, k (item.title)}
						<li style="--n: {k}">
							{@render icon(item.icon)}
							<div><h4>{item.title}</h4><p class="muted">{item.text}</p></div>
							<StatusPill tone={stTone[item.s]}>{stText[item.s]}</StatusPill>
						</li>
					{/each}
				</ul>
			</div>
		</div>
	</section>

	<section class="band alt" aria-labelledby="stock">
		{@render heading('stock', 'Know what’s on the shelf, and what’s selling', 'Spot what is running low before a customer asks for it, and see which days are your busiest.', 'now')}
		<div class="wrap two">
			<div class="tile" use:reveal>
				<h3>Your shelves</h3>
				{#each stock as s (s.name)}
					<div class="shelf">
						<span>{s.name}</span>
						<div class="track"><i class:low={s.low} style="width: {s.pct}%"></i></div>
						<b class:bad={s.low} class:good={!s.low}>{s.low ? 'Low' : 'Good'}</b>
					</div>
				{/each}
				<span class="note">Sample numbers for illustration</span>
			</div>
			<div class="tile" use:reveal style="--i: 1">
				<h3>Your busiest days</h3>
				<div class="chart tall">
					{#each week as w (w.d)}
						<div><i class:soft={!w.best} style="height: {w.v}%"></i><span>{w.d}</span></div>
					{/each}
				</div>
				<span class="note">Saturdays are best. Time to stock up on Friday.</span>
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="restock">
		{@render heading('restock', 'Never say “sorry, it’s finished”', 'How your shelf stays full, round after round.')}
		<StepFlow steps={restockSteps} note="Then it starts again with the next sale." />
	</section>

	<section class="band" aria-labelledby="money">
		{@render heading('money', 'Know where every rupee is', 'Cash, bank and wallet balances, how customers paid, and what you spent, all in one place.', 'now')}
		<MoneyStreams />
		<div class="wrap three">
			<div class="tile" use:reveal>
				<h3>Your money accounts</h3>
				{#each accounts as a (a.name)}
					<div class="line"><span>{a.name}</span><b use:countup={{ to: a.amount, prefix: 'Rs ' }}>Rs {a.amount.toLocaleString('en-US')}</b></div>
				{/each}
				<div class="row"><StatusPill>Coming soon</StatusPill><span class="note">Connect your bank</span></div>
			</div>
			<div class="tile" use:reveal style="--i: 1">
				<h3>How customers paid today</h3>
				<div class="donut" style="--cut1: {paid[0].pct}%; --cut2: {paid[0].pct + paid[1].pct}%" aria-hidden="true"><span>Today</span></div>
				{#each paid as p (p.how)}
					<div class="line"><span><i class="key {p.k}"></i>{p.how}</span><b>{p.pct}%</b></div>
				{/each}
				<span class="note">Sample numbers for illustration</span>
			</div>
			<div class="tile" use:reveal style="--i: 2">
				<h3>This month’s expenses</h3>
				{#each expenses as [what, amt] (what)}
					<div class="line"><span>{what}</span><b>{amt}</b></div>
				{/each}
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="left">
		{@render heading('left', 'What is left at the end of the day?', 'Sales, minus what you paid out.')}
		<MoneyFlow />
	</section>

	<section class="band alt" aria-labelledby="people">
		{@render heading('people', 'Buying from suppliers, double-checked', 'Order, receive, check the bill, pay. Every step is recorded, and a bill that doesn’t match what arrived is flagged before you pay it.', 'now')}
		<div class="wrap tile buyflow" use:reveal>
			<ol>
				{#each [['Order sent', 'truck'], ['Goods arrive', 'box'], ['Bill checked', 'calc'], ['Paid', 'wallet']] as [label, ic], n (label)}
					<li style="--n: {n}"><span class="chip">{@render icon(ic)}</span>{label}</li>
				{/each}
			</ol>
			<p class="callout">Bill says 12 boxes, 10 arrived? You hear about it before you pay.</p>
		</div>
		<div class="wrap two">
			<div class="tile" use:reveal>
				<h3>Your suppliers</h3>
				{#each suppliers as sp (sp.name)}
					<div class="line"><strong>{sp.name}</strong><span class:caution={sp.warn} class:good={!sp.warn}>{sp.note}</span></div>
				{/each}
			</div>
			<div class="tile" use:reveal style="--i: 1">
				<h3>Your regulars</h3>
				{#each regulars as c (c.name)}
					<div class="line">
						<span><strong>{c.name}</strong> <span class="muted">{c.visits} visits</span></span>
						<b>{c.total}</b>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="team">
		{@render heading('team', 'Your team, your rules', 'Give each person their own sign-in and decide what they can do. A cashier can sell. Only you change prices.', 'now')}
		<div class="wrap narrow tile" use:reveal>
			<table>
				<thead>
					<tr><th scope="col">What they can do</th>{#each roles as r (r)}<th scope="col">{r}</th>{/each}</tr>
				</thead>
				<tbody>
					{#each perms as [label, on] (label)}
						<tr>
							<th scope="row">{label}</th>
							{#each on as v, c (c)}
								<td class:good={v}>{v ? '✓' : '–'}<span class="sr-only">{v ? 'Allowed' : 'Not allowed'}</span></td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="band alt" aria-labelledby="orders">
		{@render heading('orders', 'Every order, and every customer kept in the loop', 'See what customers ordered, where each order stands, and tell them when it is ready with a WhatsApp message from your own shop numbers (link more than one). Automatic updates are on their way.', 'now')}
		<div class="wrap narrow tile" use:reveal>
			<div class="line"><strong>Sana’s order</strong><span class="muted">3 items, Rs 2,850</span></div>
			<ol class="stepper">
				{#each steps as step, n (step)}
					<li style="--n: {n}"><i>{n + 1}</i>{step}</li>
				{/each}
			</ol>
			<p class="bubble">Hi Sana, your order is ready for pickup!</p>
		</div>
	</section>

	<section class="band" aria-labelledby="deliveries">
		{@render heading('deliveries', 'Deliveries you can follow', 'Send an order out and watch it travel from your shop to your customer’s door, so nobody has to ask “where is it?”', 'soon')}
		<div class="wrap narrow tile route" use:reveal>
			<svg viewBox="0 0 320 150" role="img" aria-label="A delivery moving from the shop to a customer">
				<path class="road" d="M30 110 C 90 20, 150 140, 200 70 S 280 40, 292 38" />
				<circle class="from" cx="30" cy="110" r="7" />
				<circle class="to" cx="292" cy="38" r="7" />
				<circle class="rider" r="6" />
			</svg>
			<div class="line stages"><span>Packed</span><span>On the way</span><span>Delivered</span></div>
		</div>
	</section>

	<section class="band alt" aria-labelledby="store">
		{@render heading('store', 'Put your shop online', 'Your shop can have its own online home. A customer app is coming, so people can find it, see what you sell and talk to you. Going online is your choice.', 'rolling')}
		<OnlineShop />
		<div class="wrap narrow tile" use:reveal aria-hidden="true">
			<div class="address">your-shop-name</div>
			<div class="swatches">
				{#each themes as t, n (t)}<div><i class="c{n}"></i>{t}</div>{/each}
			</div>
			<div class="pagechips">{#each pages as p (p)}<span>{p}</span>{/each}</div>
		</div>
	</section>

	<section class="band alt" aria-labelledby="capp">
		{@render heading('capp', 'An app for your customers', 'Soon, people nearby can find your shop, see what you have and talk to you.', 'soon')}
		<CustomerApp />
	</section>

	<section class="band" aria-labelledby="shops">
		{@render heading('shops', 'More than one shop? One login.', 'Switch between your shops with a tap. Each one stays separate and private.', 'now')}
		<ShopsToPhone />
		<div class="wrap three">
			{#each shops as s, n (s.name)}
				<article class="tile" use:reveal style="--i: {n}">
					<h3>{s.name}</h3>
					<StatusPill tone={s.open ? 'ok' : 'neutral'} pulse={s.open}>{s.open ? 'Open' : 'Closed'}</StatusPill>
					<span class="figure">{s.sales}</span>
				</article>
			{/each}
		</div>
	</section>

	<section class="band alt" aria-labelledby="safe">
		{@render heading('safe', 'Only you can open your shop', 'Layers of protection keep strangers out. Your sales, your stock and your customers stay yours, and no other business can ever see them.', 'now')}
		<Shield />
		<div class="wrap two">
			<div class="tile" use:reveal>
				<span class="muted">Enter the code from your phone</span>
				<div class="digits" aria-hidden="true">
					{#each [4, 8, 2, 9, 1, 6] as d, n (n)}<i style="--n: {n}">{d}</i>{/each}
				</div>
				<span class="good">✓ Welcome back</span>
			</div>
			<div class="tile" use:reveal style="--i: 1">
				<h3>Layers of protection</h3>
				<ol class="locks">
					{#each locks as l, n (l.title)}
						<li style="--n: {n}">
							<i>{n + 1}</i>
							<span><strong>{l.title}</strong><small>{l.text}</small></span>
							<StatusPill tone={stTone[l.s]}>{stText[l.s]}</StatusPill>
						</li>
					{/each}
				</ol>
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="ai">
		{@render heading('ai', 'Just ask your shop', 'Type a question in plain words and get an answer from your own numbers. No reports to build, no menus to hunt through.', 'rolling')}
		<div class="wrap two">
			<div class="tile" use:reveal>
				<h3>Ask anything</h3>
				<div class="chat" aria-hidden="true">
					{#each aiChat as m, n (n)}<p class="msg {m[0]}" style="--n: {n}">{m[1]}</p>{/each}
				</div>
				<span class="note">Sample conversation for illustration</span>
			</div>
			<div class="tile" use:reveal style="--i: 1">
				<h3>Safe by design</h3>
				<p class="muted">The assistant lives only in the screen you are looking at. It is kept apart from your shop’s data.</p>
				<ul class="assure">
					{#each aiRules as r (r)}<li>{r}</li>{/each}
				</ul>
			</div>
		</div>
		<div class="wrap tile buyflow" use:reveal>
			<ol aria-label="How a question travels">
				{#each aiPath as p, n (p[0])}
					<li style="--n: {n}"><span class="chip">{@render icon(p[1])}</span>{p[0]}</li>
				{/each}
			</ol>
			<p class="callout">Your question goes through the gateway, which checks who you are before anything is read.</p>
		</div>
	</section>

	<section class="band" aria-labelledby="trials">
		{@render heading('trials', 'We attack it before your customers can', 'Double taps, power cuts, everyone at once. Here is what happens, and the latest results.')}
		<TrialShow />
		<ProofWall />
	</section>

	<section class="band alt" aria-labelledby="proof">
		{@render heading('proof', 'Built to be trusted with your money', 'We don’t just build features. We try to break them first, thousands of times, so your shop never has to find the problems for us.')}
		<div class="wrap proof">
			<TrustEngine />
			<div class="tile plug" use:reveal>
				<h3>We pull the plug in the middle of a sale</h3>
				<p class="muted">On purpose. The sale must pick up exactly where it stopped: nothing lost, nothing charged twice.</p>
				<div class="pbar" aria-hidden="true"><b class="fill"></b><span class="bolt">⚡</span></div>
				<ol class="pstages" aria-hidden="true"><li>Item added</li><li>Payment taken</li><li>Stock counted</li><li>Receipt saved</li></ol>
				<p class="pmsg" aria-hidden="true"><span class="a">Power cut…</span><span class="b">✓ Picked up exactly where it stopped</span></p>
			</div>
			<ul class="drills">
				{#each drills as d (d[0])}
					<li use:reveal>{@render icon(d[2])}<strong>{d[0]}</strong><span class="muted">{d[1]}</span></li>
				{/each}
			</ul>
		</div>
	</section>

	<section class="band" aria-labelledby="devices">
		{@render heading('devices', 'Use the devices you already have', 'The same shop and the same numbers, on all of them.')}
		<div class="wrap three">
			{#each devices as d, n (d.name)}
				<article class="tile center" use:reveal style="--i: {n}">
					{@render icon(d.icon)}
					<h3>{d.name}</h3>
				</article>
			{/each}
		</div>
	</section>

	<section class="band alt" aria-labelledby="faq">
		{@render heading('faq', 'Questions shopkeepers ask', 'Straight answers.')}
		<div class="wrap narrow">
			{#each faqs as [q, a] (q)}
				<details><summary>{q}</summary><p class="muted">{a}</p></details>
			{/each}
		</div>
	</section>

	<section class="band closing" aria-labelledby="closing">
		{@render heading('closing', 'Come and take a look at your shop', 'It takes a couple of minutes to get started.')}
		<div class="actions">
			<a class="btn primary pill" href={appPath('/register')}>Create your account</a>
			<a class="btn pill" href={appPath('/login')}>Sign in</a>
		</div>
		<p class="note">
			Want an online storefront as well? That’s optional, and you can add it any time later.
			<a href={appPath('/create-storefront')}>Learn more</a>
		</p>
	</section>
</div>

<style>
	/* The landing page runs edge to edge. */
	:global(.main:has(> .land)) { display: block; max-width: none; padding: 0; }

	.land { --page: var(--surface); --tile: var(--card); }
	/* Gold dark is the default, including before the saved theme loads. */
	:global(:root:not([data-theme='light'], [data-theme='noir'], [data-theme='editorial'])) .land { --page: #000; --tile: #14130f; }

	.band { padding: clamp(72px, 11vw, 144px) 20px; background: var(--page); color: var(--text); display: grid; grid-template-columns: minmax(0, 1fr); gap: 56px; justify-items: center; }
	.band.alt { background: var(--alt); --tile: var(--elevated); }
	/* In gold dark the alternate bands turn ivory, so their tokens turn with them. */
	:global(:root:not([data-theme='light'], [data-theme='noir'], [data-theme='editorial'])) .band.alt {
		--alt: #faf7f0; --card: #fff; --elevated: #fff; --tile: #fff;
		--border: #e6dfd1; --border-subtle: #efe9dc; --border-gold: #d4af37;
		--primary: #7e6214; --primary-hover: #9a7a1e; --primary-tint: #f5edd8; --on-primary: #fff;
		--text: #1a1714; --text-2: #4a453e; --muted: #6f6a60;
		--success: #5f6b45; --success-tint: #eff3ea; --warning: #8a5a1e; --warning-tint: #fbf1e0;
		--danger: #8c2b2b; --danger-tint: #f5e8e8;
	}

	.wrap { width: min(1080px, 100%); margin: 0; padding: 0; list-style: none; display: grid; gap: 20px; }
	.wrap.narrow { width: min(680px, 100%); }
	.two { grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); }
	.three { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
	.four { grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); }
	.tile { background: var(--tile); border-radius: 28px; padding: clamp(24px, 3vw, 40px); display: grid; gap: 14px; align-content: start; min-width: 0; }
	.center { justify-items: center; text-align: center; }

	.head { display: grid; gap: 20px; justify-items: center; text-align: center; max-width: 900px; }
	h1, h2 { font-weight: 800; letter-spacing: -0.04em; text-wrap: balance; }
	h1 { font-size: clamp(3rem, 8.5vw, 6.5rem); line-height: 1.02; }
	h2 { font-size: clamp(2.25rem, 5.5vw, 4.25rem); line-height: 1.07; }
	h1 em { font-style: normal; color: var(--primary); }
	h3 { font-size: 1.4rem; letter-spacing: -0.02em; }
	h4 { margin: 0; font-size: 1.05rem; }
	.head p, .lead { max-width: 56ch; font-size: clamp(1.1rem, 2vw, 1.4rem); line-height: 1.5; color: var(--muted); }
	.note { font-size: 0.85rem; color: var(--muted); }
	.figure { font-size: 1.6rem; font-weight: 800; letter-spacing: -0.02em; }

	.hero { gap: 28px; text-align: center; background: radial-gradient(ellipse 60% 40% at 50% 76%, var(--primary-tint), var(--page)); }
	.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
	.btn.pill { min-height: 52px; padding: 0 32px; border-radius: 999px; }

	.device { width: min(1040px, 100%); margin-top: 40px; padding: 10px; border-radius: 30px; background: linear-gradient(160deg, var(--border-gold), var(--border) 30%, var(--border) 70%, var(--border-gold)); box-shadow: 0 60px 140px var(--glow); }
	.screen { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; padding: clamp(18px, 3vw, 40px); border-radius: 21px; background: var(--tile); text-align: left; }
	.switch { justify-self: end; display: flex; gap: 4px; padding: 4px; border-radius: 999px; background: var(--alt); }
	.switch button { min-height: 40px; padding: 0 20px; border: 0; border-radius: 999px; background: transparent; color: var(--text); font: inherit; font-size: 0.9rem; font-weight: 700; cursor: pointer; }
	.switch button[aria-pressed='true'] { background: var(--primary); color: var(--on-primary); }
	.caption { color: var(--muted); }
	.total { font-size: clamp(2.8rem, 7vw, 5.25rem); line-height: 1; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }

	.chart { display: flex; align-items: stretch; gap: clamp(6px, 1.4vw, 16px); height: 180px; }
	.chart.tall { height: 220px; }
	.chart div { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; gap: 8px; text-align: center; font-size: 0.75rem; color: var(--muted); }
	.chart i { border-radius: 8px 8px 3px 3px; background: linear-gradient(var(--primary), var(--primary-tint)); transition: height 0.7s cubic-bezier(0.34, 1.56, 0.64, 1); }
	.chart i.soft { background: var(--primary-tint); }
	.chart span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; margin: 0; }
	.tiles div { padding: 16px 20px; border-radius: 16px; background: var(--alt); }
	.tiles dt { font-size: 0.85rem; color: var(--muted); }
	.tiles dd { margin: 0; font-size: 1.2rem; font-weight: 700; }

	/* Shared: the round icon node, and the light that runs through it. */
	.chip {
		--chip-b: color-mix(in srgb, var(--primary) 28%, var(--border));
		display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 50%;
		background-color: var(--tile); border: 1px solid var(--chip-b); color: var(--primary);
		animation: orb 7.2s ease-in-out infinite; animation-delay: calc(var(--n) * var(--step));
	}
	.chip .icon { width: 44%; height: 44%; stroke: currentColor; }
	@keyframes orb { /* themed lit: same gold as the centre disc */
		0%, 6%, 34%, 100% { background-color: var(--tile); border-color: var(--chip-b); color: var(--primary); box-shadow: 0 0 0 0 transparent; }
		10%, 24% {
			background-color: color-mix(in srgb, var(--border-gold) 45%, var(--primary));
			border-color: var(--border-gold); color: var(--on-primary);
			box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary) 16%, transparent);
		}
	}

	/* Three facts, split by hairlines. */
	.facts { display: grid; grid-template-columns: 1fr; margin-top: 72px; padding-top: 40px; border-top: 1px solid var(--border-subtle); text-align: center; }
	.facts p { display: grid; justify-items: center; gap: 6px; padding: 16px 24px; color: var(--muted); font-size: 0.92rem; }
	.facts p + p { border-top: 1px solid var(--border-subtle); }
	.facts strong { font-size: clamp(2.6rem, 5vw, 3.5rem); line-height: 1.1; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; color: var(--primary); }
	@media (min-width: 760px) {
		.facts { grid-template-columns: repeat(3, 1fr); }
		.facts p + p { border-top: 0; border-left: 1px solid var(--border-subtle); }
	}

	.when { font-size: 1.6rem; font-weight: 800; color: var(--primary); letter-spacing: -0.02em; }

	.icon { width: 32px; height: 32px; fill: none; stroke: var(--primary); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
	.center .icon { width: 56px; height: 56px; }

	.shelf { display: grid; grid-template-columns: 6.5rem 1fr 3rem; align-items: center; gap: 12px; font-weight: 600; }
	.track { height: 12px; border-radius: 999px; background: var(--alt); overflow: hidden; }
	.track i { display: block; height: 100%; border-radius: 999px; background: var(--success); }
	.track i.low { background: var(--danger); }
	.good { color: var(--success); font-weight: 700; }
	.bad { color: var(--danger); }
	.caution { color: var(--warning); font-weight: 700; }

	.line { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; padding-block: 14px; border-top: 1px solid var(--border-subtle); font-variant-numeric: tabular-nums; }
	.key { display: inline-block; width: 10px; height: 10px; margin-right: 10px; border-radius: 50%; }
	.a { background: var(--primary); } .b { background: var(--success); } .c { background: var(--warning); }

	table { width: 100%; border-collapse: collapse; text-align: center; }
	th, td { padding: 14px 4px; border-bottom: 1px solid var(--border-subtle); }
	th:first-child { text-align: left; }
	thead th { font-size: 0.85rem; color: var(--muted); }
	td { color: var(--muted); }
	td.good { color: var(--success); font-size: 1.2rem; }

	.stepper { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; font-size: 0.8rem; font-weight: 600; }
	.stepper li { display: grid; justify-items: center; gap: 8px; }
	.stepper i { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--border); font-style: normal; animation: lit 0.4s ease-out both; animation-delay: calc(0.4s + var(--n) * 0.8s); }
	@keyframes lit { to { border-color: var(--primary); background: var(--primary); color: var(--on-primary); } }
	.bubble { width: fit-content; padding: 14px 18px; border-radius: 20px 20px 20px 6px; background: var(--success-tint); }

	.route svg { width: 100%; height: auto; }
	.road { fill: none; stroke: var(--border-gold); stroke-width: 2.5; stroke-dasharray: 7 7; }
	.from { fill: var(--primary); } .to { fill: var(--success); }
	.rider { fill: var(--text); offset-path: path('M30 110 C 90 20, 150 140, 200 70 S 280 40, 292 38'); animation: ride 5s ease-in-out infinite; }
	@keyframes ride { from { offset-distance: 0%; } to { offset-distance: 100%; } }
	.stages { color: var(--muted); font-weight: 600; font-size: 0.85rem; }

	.address { padding: 10px 18px; border-radius: 999px; background: var(--alt); color: var(--muted); font-size: 0.85rem; }
	.swatches { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-size: 0.85rem; font-weight: 600; text-align: center; }
	.swatches i { display: block; height: 120px; margin-bottom: 8px; border-radius: 16px; }
	.c0 { background: linear-gradient(135deg, #c9a227, #3a2f14); } .c1 { background: linear-gradient(135deg, #7cae7a, #1f3a24); } .c2 { background: linear-gradient(135deg, #f5f1e6, #cfc7b3); }
	.pagechips { display: flex; flex-wrap: wrap; gap: 8px; }
	.pagechips span { padding: 6px 14px; border-radius: 999px; background: var(--alt); font-size: 0.85rem; font-weight: 600; }

	.digits { display: flex; gap: 8px; }
	.digits i { flex: 1; display: grid; place-items: center; height: 64px; border-radius: 14px; background: var(--alt); font-style: normal; font-size: 1.6rem; font-weight: 800; animation: pop 0.35s ease-out both; animation-delay: calc(0.3s + var(--n) * 0.25s); }

	details { border-bottom: 1px solid var(--border); }
	summary { cursor: pointer; padding-block: 22px; font-size: 1.15rem; font-weight: 700; }
	details p { padding-bottom: 22px; }

	.closing { gap: 32px; text-align: center; background: radial-gradient(ellipse 60% 80% at 50% 100%, var(--primary-tint), var(--page)); }

	/* ---- Final polish: motion ---- */
	.fx { translate: 0 var(--py, 0px); }
	.band.hero { overflow: clip; }

	/* Thin gold scroll-progress line (browsers without scroll timelines simply do not show it). */
	.scrollbar { display: none; }
	@supports (animation-timeline: scroll()) {
		.scrollbar {
			display: block; position: fixed; inset: 0 0 auto 0; height: 2px; z-index: 40; pointer-events: none;
			background: linear-gradient(90deg, var(--border-gold), var(--primary));
			transform-origin: 0 50%; scale: 0 1; animation: scrollgrow linear both; animation-timeline: scroll(root);
		}
	}
	@keyframes scrollgrow { to { scale: 1 1; } }

	/* Buttons: spring on press, lift on hover, a shine on the primary. */
	.btn.pill {
		position: relative; overflow: hidden;
		transition: translate 0.25s var(--ease), scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s var(--ease), background 0.15s, border-color 0.15s;
	}
	.btn.pill:hover { translate: 0 -2px; }
	.btn.pill:active { scale: 0.95; }
	.btn.pill.primary::after {
		content: ''; position: absolute; inset: 0 auto 0 0; width: 50%; pointer-events: none;
		background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.35), transparent);
		transform: translateX(-130%) skewX(-18deg); transition: transform 0.8s var(--ease);
	}
	.btn.pill.primary:hover::after { transform: translateX(300%) skewX(-18deg); }
	.closing .btn.primary { animation: cta-glow 3.2s ease-out infinite; }
	@keyframes cta-glow {
		0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 40%, transparent); }
		70%, 100% { box-shadow: 0 0 0 16px transparent; }
	}

	/* Dashboard tabs bounce when pressed. */
	.switch button { transition: background 0.25s var(--ease), color 0.25s var(--ease), scale 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
	.switch button:active { scale: 0.92; }

	/* Bars grow in when they are first seen. */
	@keyframes rise { from { height: 0; } }
	@keyframes fill { from { width: 0; } }
	.chart i { animation: rise 0.9s var(--ease) backwards; }
	.track i { animation: fill 1s var(--ease) backwards; }

	/* Jelly on hover: feature icons and the orbit's nodes. */
	@keyframes squish { 25% { scale: 1.25 0.8; } 45% { scale: 0.88 1.15; } 65% { scale: 1.06 0.96; } 100% { scale: 1; } }
	.icon { transform-origin: 50% 80%; }
	@media (hover: hover) {
	}

	/* FAQ */
	summary { transition: color 0.2s var(--ease); }
	summary:hover { color: var(--primary); }
	details[open] > p { animation: fade-up 0.4s var(--ease) both; }
	/* ---- landing-v2: infographics ---- */

	/* Three layers */
	.layers { gap: 0; justify-items: stretch; }
	.layer { display: grid; gap: 20px; padding: clamp(22px, 3vw, 32px); border-radius: 28px; background: var(--tile); }
	@media (min-width: 900px) { .layer { grid-template-columns: 280px minmax(0, 1fr); align-items: center; } }
	.lh { display: flex; gap: 16px; align-items: flex-start; }
	.num { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 50%; background: var(--primary); color: var(--on-primary); font-weight: 800; }
	.chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
	.chips li { display: inline-flex; align-items: center; gap: 10px; padding: 10px 16px; border-radius: 999px; background: var(--alt); font-weight: 600; font-size: 0.92rem; }
	.chips .icon { width: 20px; height: 20px; }
	.drip { position: relative; justify-self: center; width: 1px; height: 44px; background: var(--border-gold); opacity: 0.6; }
	.drip::after { content: ''; position: absolute; left: -3px; top: 0; width: 7px; height: 7px; border-radius: 50%; background: var(--primary); animation: fall 2.4s ease-in infinite; }
	@keyframes fall { from { top: 0; opacity: 0; } 20% { opacity: 1; } to { top: 100%; opacity: 0; } }

	/* Readiness meter + explorer */
	.meter-wrap { gap: 14px; }
	.meter { display: flex; height: 18px; border-radius: 999px; overflow: hidden; background: var(--alt); }
	.meter i { display: block; height: 100%; animation: fill 1s var(--ease) backwards; }
	.meter .now, .legend .now { background: var(--success); }
	.meter .rolling, .legend .rolling { background: var(--warning); }
	.meter .soon, .legend .soon { background: var(--border); }
	.legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 24px; color: var(--muted); font-size: 0.9rem; }
	.legend li { display: flex; align-items: center; }
	.legend .dot { display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 50%; }
	.explorer { gap: 20px; }
	.tabs { justify-self: center; display: flex; gap: 6px; max-width: 100%; overflow-x: auto; padding: 4px; border-radius: 999px; background: var(--alt); }
	.tabs button { flex: none; min-height: 42px; padding: 0 20px; border: 0; border-radius: 999px; background: transparent; color: var(--text); font: inherit; font-size: 0.92rem; font-weight: 700; cursor: pointer; transition: background 0.25s var(--ease), color 0.25s var(--ease); }
	.tabs button.on { background: var(--primary); color: var(--on-primary); }
	.panel { display: grid; gap: 16px; }
	.caps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 12px; }
	.caps li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 16px; padding: 20px 24px; border-radius: 20px; background: var(--tile); animation: fade-up 0.4s var(--ease) both; animation-delay: calc(var(--n, 0) * 60ms); }

	/* Money donut */
	.donut { position: relative; width: min(200px, 100%); aspect-ratio: 1; justify-self: center; border-radius: 50%; background: radial-gradient(circle, var(--tile) 56%, transparent 57%), conic-gradient(var(--primary) 0 var(--cut1), var(--success) 0 var(--cut2), var(--warning) 0); animation: spinin 1.2s var(--ease) backwards; }
	.donut span { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 700; color: var(--muted); }
	@keyframes spinin { from { transform: rotate(-90deg) scale(0.8); opacity: 0; } }

	/* Supplier flow */
	.buyflow { --step: 1.2s; }
	.buyflow ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
	.buyflow li { position: relative; display: grid; justify-items: center; gap: 8px; text-align: center; font-weight: 600; font-size: 0.9rem; }
	.buyflow li:not(:last-child)::after { content: ''; position: absolute; top: 24px; left: calc(50% + 32px); width: calc(100% - 64px); height: 1px; background: var(--border-gold); opacity: 0.5; }
	.callout { padding: 12px 16px; border-radius: 14px; background: var(--warning-tint); color: var(--warning); font-weight: 600; font-size: 0.9rem; }

	/* Security layers */
	.locks { list-style: none; margin: 0; padding: 0; display: grid; }
	.locks li { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--border-subtle); }
	.locks i { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid var(--border); font-style: normal; font-weight: 800; font-size: 0.85rem; animation: lockon 9s ease-in-out infinite; animation-delay: calc(var(--n) * 1s); }
	.locks small { display: block; color: var(--muted); font-size: 0.85rem; }
	@keyframes lockon {
		0%, 4%, 22%, 100% { background: transparent; border-color: var(--border); color: var(--text); }
		8%, 16% { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
	}

	/* Proof */
	.proof { gap: 20px; }
	.pbar { position: relative; height: 14px; margin-block: 18px 6px; border-radius: 999px; background: var(--alt); }
	.pbar .fill { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--primary); animation: pfill 9s ease-in-out infinite; }
	.pbar .bolt { position: absolute; top: 50%; left: 55%; translate: -50% -50%; font-size: 1.6rem; opacity: 0; animation: pbolt 9s infinite; }
	@keyframes pfill { 0% { width: 0; } 30%, 50% { width: 55%; } 85%, 96% { width: 100%; } 100% { width: 0; } }
	@keyframes pbolt { 0%, 31% { opacity: 0; } 33% { opacity: 1; } 36% { opacity: 0.2; } 39%, 48% { opacity: 1; } 52%, 100% { opacity: 0; } }
	.pstages { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; font-size: 0.8rem; font-weight: 600; color: var(--muted); text-align: center; }
	.pmsg { position: relative; height: 1.6em; font-weight: 700; }
	.pmsg span { position: absolute; left: 0; opacity: 0; }
	.pmsg .a { color: var(--danger); animation: pa 9s infinite; }
	.pmsg .b { color: var(--success); animation: pb 9s infinite; }
	@keyframes pa { 0%, 32% { opacity: 0; } 34%, 50% { opacity: 1; } 54%, 100% { opacity: 0; } }
	@keyframes pb { 0%, 84% { opacity: 0; } 88%, 96% { opacity: 1; } 99%, 100% { opacity: 0; } }
	.drills { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
	.drills li { display: grid; gap: 6px; align-content: start; padding: 22px; border-radius: 20px; background: var(--tile); }
	.drills span { font-size: 0.9rem; line-height: 1.4; }

	@media (max-width: 559px) {
		.buyflow ol, .pstages { grid-template-columns: repeat(2, 1fr); }
		.buyflow li::after { display: none; }
	}
	@media (prefers-reduced-motion: reduce) {
		.drip::after, .locks i, .buyflow .chip, .donut { animation: none; }
		.pbar .fill { animation: none; width: 100%; }
		.pbar .bolt, .pmsg .a { display: none; }
		.pmsg .b { animation: none; opacity: 1; }
	}

	/* ---- landing-v3: assistant ---- */
	/* Assistant */
	.chat { display: grid; gap: 12px; }
	.msg { max-width: 88%; padding: 12px 16px; border-radius: 18px; line-height: 1.45; animation: msgin 14s ease-in-out infinite both; animation-delay: calc(var(--n) * 1.6s); }
	.msg.me { justify-self: end; background: var(--primary); color: var(--on-primary); border-bottom-right-radius: 6px; }
	.msg.bot { background: var(--alt); border-bottom-left-radius: 6px; }
	@keyframes msgin { 0% { opacity: 0; translate: 0 10px; } 5%, 86% { opacity: 1; translate: 0 0; } 94%, 100% { opacity: 0; } }
	.assure { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
	.assure li { display: flex; gap: 10px; line-height: 1.45; }
	.assure li::before { content: '✓'; color: var(--success); font-weight: 800; }
	@media (prefers-reduced-motion: reduce) { .msg { animation: none; } }

	/* ---- landing-v4: eventual-consistency simulation ---- */
	.sim { gap: 20px; }
	.simtop { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
	.scap { margin: 0; min-height: 2.9em; max-width: 60ch; font-weight: 600; line-height: 1.45; }
	.badge { padding: 6px 14px; border-radius: 999px; background: var(--warning-tint); color: var(--warning); font-size: 0.85rem; font-weight: 700; font-variant-numeric: tabular-nums; transition: background 0.3s, color 0.3s; }
	.badge.ok { background: var(--success-tint); color: var(--success); }
	.mesh { width: 100%; height: auto; overflow: visible; }
	.zone { fill: var(--alt); stroke: var(--border-gold); stroke-opacity: 0.5; stroke-dasharray: 4 6; }
	.zl, .nl, .ol, .al { fill: var(--muted); font-size: 13px; font-weight: 600; }
	.zl { font-size: 14px; }
	.lk { stroke: var(--border-gold); stroke-width: 1.5; opacity: 0.55; }
	.lk.wan { stroke-width: 2; opacity: 0.75; }
	.lk.cut { stroke: var(--danger); stroke-dasharray: 6 8; opacity: 1; }
	.xbg { fill: var(--danger-tint); stroke: var(--danger); }
	.xt { fill: var(--danger); font-size: 14px; font-weight: 800; }
	.hubdot { fill: var(--primary); }
	.pulse { fill: none; stroke: var(--success); stroke-width: 1.5; transform-box: fill-box; transform-origin: center; animation: lanping 2.4s ease-out infinite; }
	.pulse.p2 { animation-delay: 1.2s; }
	@keyframes lanping { from { transform: scale(1); opacity: 0.7; } to { transform: scale(4); opacity: 0; } }
	.nc { fill: var(--tile); stroke: var(--warning); stroke-width: 2; transition: stroke 0.3s; }
	.fresh .nc { stroke: var(--success); }
	.ic { fill: none; stroke: var(--primary); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
	.dt { fill: var(--primary); }
	.dt.miss { fill: none; stroke: var(--warning); stroke-width: 1.4; }
	.pk { filter: drop-shadow(0 0 4px color-mix(in srgb, var(--primary) 55%, transparent)); }
	.burst { fill: none; stroke: var(--primary); stroke-width: 2; }
	.plus { fill: var(--primary); font-size: 15px; font-weight: 800; }
	.flag { fill: var(--warning-tint); stroke: var(--warning); }
	.flt { fill: var(--warning); font-size: 12px; font-weight: 800; }
	.simrow { display: grid; gap: 20px; align-items: center; }
	@media (min-width: 760px) { .simrow { grid-template-columns: minmax(0, 1fr) 220px; } }
	.chart2 { width: 100%; height: auto; }
	.outage { fill: var(--danger-tint); opacity: 0.7; }
	.ol { fill: var(--danger); }
	.base { stroke: var(--border); stroke-dasharray: 3 5; }
	.axis { stroke: var(--border); }
	.area { fill: var(--primary-tint); opacity: 0.8; }
	.ln { fill: none; stroke: var(--primary); stroke-width: 2.5; stroke-linejoin: round; }
	.cur { fill: var(--primary); stroke: var(--tile); stroke-width: 2; }
	.reads { display: grid; gap: 10px; }
	.reads p { display: grid; gap: 2px; margin: 0; }
	.reads small { color: var(--muted); font-size: 0.8rem; }
	.reads strong { font-size: 1.5rem; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
	.reads .gap { color: var(--warning); font-weight: 700; }
	.reads .gap.ok { color: var(--success); }
	.lgd { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 22px; color: var(--muted); font-size: 0.85rem; }
	.lgd li { display: flex; align-items: center; gap: 8px; }
	.lg { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); }
	.lg.miss { background: none; border: 1.5px solid var(--warning); }
	.lg.pk2 { background: var(--text); }

	/* ---- landing-v4: scroll story ---- */
	.rail { gap: 0; justify-items: center; }
	.stick { align-self: start; width: 100%; display: grid; gap: 14px; }
	.hub2 { gap: 0; justify-items: stretch; }
	.hub2 .facts { margin-top: 0; }
	.rb { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; width: 100%; margin-inline: auto; }
	.rb .receipt, .rb .wa { grid-column: 1 / -1; }
	.wires, .cue, .prog { display: none; }
	.w { position: relative; display: grid; gap: 8px; align-content: start; min-width: 0; padding: 14px 16px; border-radius: 20px; background: var(--tile); border: 1px solid var(--border-subtle); transition: box-shadow 0.3s var(--ease), border-color 0.3s; }
	.w.hot { border-color: var(--border-gold); box-shadow: 0 0 0 1px var(--border-gold), 0 18px 36px -22px var(--glow); }
	.w h4 { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--muted); font-size: 1em; font-weight: 700; }
	.w h4 .icon { width: 1.3em; height: 1.3em; }
	.okb { position: absolute; top: 10px; right: 12px; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--success-tint); color: var(--success); font-size: 0.7rem; font-style: normal; font-weight: 800; }
	.big { font-size: 1.6em; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.mid { font-size: 1.2em; font-variant-numeric: tabular-nums; }
	.row2 { display: grid; grid-template-columns: 5.4em 1fr; gap: 8px; align-items: center; font-weight: 600; }
	.row2 .track { height: 9px; }
	.receipt header { display: flex; justify-content: space-between; padding-bottom: 8px; border-bottom: 1px dashed var(--border); color: var(--muted); font-weight: 700; }
	.receipt ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
	.receipt li { display: flex; justify-content: space-between; gap: 10px; }
	.receipt .offer { color: var(--success); font-weight: 700; }
	.tot { display: flex; justify-content: space-between; align-items: baseline; padding-top: 8px; border-top: 1px dashed var(--border); }
	.tot strong { font-size: 1.7em; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.stamp { position: absolute; right: 14px; top: 38%; rotate: -12deg; padding: 2px 10px; border: 2px solid var(--success); border-radius: 8px; color: var(--success); font-style: normal; font-weight: 800; letter-spacing: 0.08em; }
	.sug { display: grid; gap: 2px; margin: 0; }
	.sug small { color: var(--muted); }
	.road2 { position: relative; height: 22px; border-bottom: 2px dashed var(--border-gold); }
	.road2 span { position: absolute; bottom: -2px; display: block; width: 22px; height: 22px; }
	.road2 .icon { width: 22px; height: 22px; }
	.coin { position: absolute; right: 16px; top: 44px; padding: 2px 10px; border-radius: 999px; background: var(--primary); color: var(--on-primary); font-size: 0.8em; font-weight: 800; }
	.who { display: flex; align-items: center; gap: 10px; }
	.who i { display: grid; place-items: center; width: 2.2em; height: 2.2em; border-radius: 50%; background: var(--primary-tint); color: var(--primary); font-style: normal; font-weight: 800; }
	.who span { display: grid; }
	.who small { color: var(--muted); font-variant-numeric: tabular-nums; }
	.mini { display: flex; align-items: flex-end; gap: 4px; height: 44px; }
	.mini i { flex: 1; border-radius: 4px 4px 2px 2px; background: var(--primary-tint); }
	.mini i.today { background: var(--primary); }
	.chatrow { display: grid; }
	.chatrow > * { grid-area: 1 / 1; }
	.typing { display: flex; gap: 4px; align-items: center; width: fit-content; padding: 10px 14px; border-radius: 16px; background: var(--alt); }
	.typing i { width: 6px; height: 6px; border-radius: 50%; background: var(--muted); animation: typedot 1s ease-in-out infinite; }
	.typing i:nth-child(2) { animation-delay: 0.15s; }
	.typing i:nth-child(3) { animation-delay: 0.3s; }
	@keyframes typedot { 50% { translate: 0 -4px; opacity: 0.4; } }
	.bub { width: fit-content; margin: 0; padding: 10px 14px; border-radius: 16px 16px 16px 4px; background: var(--success-tint); }
	.ticks { margin-left: 6px; color: var(--muted); }
	.ticks.blue { color: var(--success); }
	.wires { overflow: visible; pointer-events: none; }
	.wire0 { fill: none; stroke: var(--border-gold); stroke-width: 1; opacity: 0.3; }
	.wire1 { fill: none; stroke: var(--primary); stroke-width: 2; stroke-dasharray: 1; stroke-linecap: round; }
	.spark { fill: var(--primary); filter: drop-shadow(0 0 6px var(--primary)); }
	.prog { height: 3px; border-radius: 3px; background: var(--border-subtle); overflow: hidden; }
	.prog i { display: block; height: 100%; background: var(--primary); }
	@media (min-width: 880px) {
		.rail.live { height: 340svh; }
		.rail.live .stick { position: sticky; top: 16px; }
		.rb { display: block; aspect-ratio: 1000 / 640; width: min(100%, calc((100svh - 56px) * 1.5625)); container-type: inline-size; }
		.rb .w { position: absolute; left: calc(var(--x) * 0.1%); top: calc(var(--y) * 0.15625%); translate: -50% -50%; width: 22%; font-size: clamp(0.68rem, 1.3cqw, 0.92rem); }
		.rb .receipt { width: 23%; font-size: clamp(0.75rem, 1.5cqw, 1rem); }
		.rb .wa { width: 27%; }
		.wires { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
		.cue { display: block; position: absolute; left: 50%; top: 3%; translate: -50% 0; margin: 0; color: var(--muted); font-size: 0.9rem; font-weight: 700; }
		.prog { display: block; }
	}
	@media (prefers-reduced-motion: reduce) { .typing i, .pulse { animation: none; } }

	/* ---- easier to read ---- */
	.storycap { margin: 0; text-align: center; font-weight: 800; font-size: clamp(1rem, 2vw, 1.3rem); }
	.stamp { top: auto; bottom: 14px; left: 32%; right: auto; }
	@media (min-width: 880px) {
		.rail.live .rb { width: min(100%, calc((100svh - 170px) * 1.5625)); }
	}
</style>
