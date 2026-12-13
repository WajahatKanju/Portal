<script lang="ts">
	import { appPath } from '../../lib/paths';
	import StatusPill from '../../lib/ui/StatusPill.svelte';
	import { countup } from '../../lib/ui/countup';
	import { reveal } from '../../lib/ui/reveal';
	import { jelly } from '../../lib/ui/jelly';
	import '../../lib/ui/orbit.css';
	import { parallax } from '../../lib/ui/parallax';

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
			{ icon: 'pin', title: 'Deliveries', text: 'Send orders out and follow them to the door.', s: 'soon' }
		] },
		{ id: 'run', label: 'Run it your way', blurb: 'Fits the way you already work.', items: [
			{ icon: 'store', title: 'Many shops', text: 'Manage every shop you own with one login.', s: 'now' },
			{ icon: 'offline', title: 'Works offline', text: 'Keep selling when the internet goes down.', s: 'now' },
			{ icon: 'screen', title: 'Any device', text: 'Use Windows computers, Macs and Android devices.', s: 'now' },
			{ icon: 'key', title: 'Team sign-ins', text: 'Give each person their own sign-in and set what they can do.', s: 'soon' }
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
	/** What one sale changes, area by area. */
	const ripple: [string, string, string][] = [
		['Selling', 'Sale recorded', 'receipt'], ['Orders', 'Marked paid', 'bag'],
		['Products', 'Best sellers updated', 'box'], ['Stock', 'Counted down', 'bars'],
		['Prices', 'Charged correctly', 'tag'], ['Customers', 'Added to history', 'people'],
		['Suppliers', 'Reorder in sight', 'truck'], ['Money', 'Drawer updated', 'wallet'],
		['Payments', 'Cash noted', 'card'], ['Expenses', 'Weighed against income', 'calc'],
		['Reports', 'Today added up', 'calendar'], ['WhatsApp', 'Ready to message', 'chat']
	];

	/** Where each node sits on the orbit (a 1000 by 680 canvas, the sale at 500, 340). */
	const nodes = ripple.map(([name, change, ic], k) => {
		const a = -75 + k * 30;
		const r = (a * Math.PI) / 180;
		return { name, change, ic, a, x: +(500 + 250 * Math.cos(r)).toFixed(1), y: +(380 + 250 * Math.sin(r)).toFixed(1) };
	});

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

	<section class="band alt" aria-labelledby="hub">
		{@render heading('hub', 'One system for your whole business', 'Selling, stock, money, customers and more all work together, so you never copy a number from one place into another.')}
		<div class="wrap hub" use:reveal>
			<!-- Desktop and laptop: the radial diagram -->
			<div class="orbit" use:parallax={{ progress: true }}>
				<svg class="web" viewBox="0 0 1000 760" aria-hidden="true">
					<circle class="path" cx="500" cy="380" r="250" />
					<g class="spin">
						{#each nodes as nd, n (nd.name)}
							<line class="spoke" x1="500" y1="380" x2={nd.x} y2={nd.y} />
							<line class="pulse" x1="500" y1="380" x2={nd.x} y2={nd.y} pathLength="100" style="--n: {n}" />
						{/each}
					</g>
					<circle class="ring" cx="500" cy="380" r="120" />
					<circle class="ring r2" cx="500" cy="380" r="120" />
				</svg>
				<p class="sale"><span>One sale</span><strong>Rs 850</strong></p>
				<ul class="nodes">
					{#each nodes as nd, n (nd.name)}
						<li class="node" style="--n: {n}; --a: {nd.a}deg">
							<span class="chip">{@render icon(nd.ic)}</span>
							<span class="txt"><strong>{nd.name}</strong><span>{nd.change}</span></span>
						</li>
					{/each}
				</ul>
			</div>

			<!-- Tablet and phone: a trunk with branches -->
			<div class="stem">
				<p class="sale"><span>One sale</span><strong>Rs 850</strong></p>
				<ol class="tree">
					{#each ripple as [name, change, ic], n (name)}
						<li style="--n: {n}">
							<span class="chip">{@render icon(ic)}</span>
							<span class="lbl"><strong>{name}</strong><span>{change}</span></span>
						</li>
					{/each}
				</ol>
			</div>

			<div class="facts">
				<p><strong use:countup={{ to: readyCount }}>{readyCount}</strong><span>tools ready for your shop today</span></p>
				<p><strong>Offline</strong><span>sell even with no internet</span></p>
				<p><strong use:countup={{ to: 3 }}>3</strong><span>kinds of devices: Windows, Mac and Android</span></p>
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="day">
		{@render heading('day', 'A day in your shop', 'Here is how Portal looks after you from opening to closing.')}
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

	<section class="band alt" aria-labelledby="offline">
		{@render heading('offline', 'Works even when the internet doesn’t', 'Power cut? Wi-Fi down? Keep selling. Every sale is saved on the counter, and sent to your phone the moment the internet returns. Nothing is ever lost.', 'now')}
		<div class="wrap narrow tile offline" use:reveal aria-hidden="true">
			<div class="netbar">
				<span class="n n1">● Online</span>
				<span class="n n2">○ No internet</span>
				<span class="n n3">✓ Back online, all caught up</span>
			</div>
			{#each [['Rs 850', 'a'], ['Rs 1,200', 'b'], ['Rs 640', 'c']] as [amt, k] (k)}
				<div class="osale r{k}"><span>Sale {amt}</span><em class="saved">Saved on this device</em><em class="sent">Sent ✓</em></div>
			{/each}
		</div>
	</section>

	<section class="band" aria-labelledby="all">
		{@render heading('all', 'Everything your shop needs', 'Every tool, and whether you can use it today.')}
		<div class="wrap">
			{#each areas as a (a.id)}
				<div class="area" use:reveal>
					<div><h3>{a.label}</h3><p class="muted">{a.blurb}</p></div>
					<div class="features">
						{#each a.items as item (item.title)}
							<article class="tile">
								{@render icon(item.icon)}
								<h4>{item.title}</h4>
								<p class="muted">{item.text}</p>
								<StatusPill tone={stTone[item.s]}>{stText[item.s]}</StatusPill>
							</article>
						{/each}
					</div>
				</div>
			{/each}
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

	<section class="band" aria-labelledby="money">
		{@render heading('money', 'Know where every rupee is', 'Cash, bank and wallet balances, how customers paid, and what you spent, all in one place.', 'now')}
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
				<div class="stackbar">
					{#each paid as p (p.how)}<i class={p.k} style="width: {p.pct}%"></i>{/each}
				</div>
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

	<section class="band alt" aria-labelledby="people">
		{@render heading('people', 'Your suppliers and your regulars', 'Know who to buy from and who to thank.', 'now')}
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
		{@render heading('team', 'Your team, your rules', 'Give each person their own sign-in and decide what they can do. A cashier can sell. Only you change prices.', 'soon')}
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
		{@render heading('store', 'An online shop, if you want one', 'Choose a look, pick the pages you need, and let customers find you online. It is completely optional, and you run it from the same place as everything else.', 'rolling')}
		<div class="wrap narrow tile" use:reveal aria-hidden="true">
			<div class="address">your-shop-name</div>
			<div class="swatches">
				{#each themes as t, n (t)}<div><i class="c{n}"></i>{t}</div>{/each}
			</div>
			<div class="pagechips">{#each pages as p (p)}<span>{p}</span>{/each}</div>
		</div>
	</section>

	<section class="band" aria-labelledby="shops">
		{@render heading('shops', 'More than one shop? One login.', 'Switch between your shops with a tap. Each one stays separate and private.', 'now')}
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
		{@render heading('safe', 'Only you can open your shop', 'A quick code from your phone keeps strangers out. Your sales, your stock and your customers stay yours, and no other business can ever see them.', 'now')}
		<div class="wrap narrow tile" use:reveal>
			<span class="muted">Enter the code from your phone</span>
			<div class="digits" aria-hidden="true">
				{#each [4, 8, 2, 9, 1, 6] as d, n (n)}<i style="--n: {n}">{d}</i>{/each}
			</div>
			<span class="good">✓ Welcome back</span>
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

	/* ---- One system: a single sale ripples out into every part of the shop ---- */
	.hub { gap: 0; justify-items: stretch; }

	/* The sale: a themed seal. Gold on the gold theme, light on Noir, rust on Editorial. */
	.sale {
		position: relative; display: grid; justify-items: center; align-content: center; gap: 2px;
		padding: 24px clamp(36px, 6vw, 60px) 26px; border-radius: 24px;
		background: linear-gradient(150deg, var(--border-gold) 0%, var(--primary) 100%);
		color: var(--on-primary);
		outline: 1px solid var(--border-gold); outline-offset: 7px;
		box-shadow:
			inset 0 1px 0 rgb(255 255 255 / 0.35),
			0 0 70px -18px var(--glow),
			0 30px 60px -32px var(--glow);
	}
	/* A fine inner ring, like the edge of a coin. */
	.sale::before {
		content: ''; position: absolute; inset: 7px; border-radius: inherit; pointer-events: none;
		border: 1px solid color-mix(in srgb, var(--on-primary) 30%, transparent);
	}
	.sale span { font-size: 0.9rem; font-weight: 600; letter-spacing: 0.01em; opacity: 0.85; }
	.sale strong { font-size: clamp(2.5rem, 5vw, 3.25rem); line-height: 1.05; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; text-shadow: 0 1px 0 rgb(0 0 0 / 0.12); }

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

	/* ---- Desktop and laptop: the radial diagram ---- */
	.orbit { display: none; --step: 0.3s; }
	.stem { display: block; }
	@media (min-width: 880px) {
		.orbit { display: block; position: relative; container-type: inline-size; aspect-ratio: 1000 / 680; }
		.stem { display: none; }
	}
	.web { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; }
	.web .path { fill: none; stroke: var(--border-gold); stroke-width: 1; stroke-dasharray: 1.5 7; opacity: 0.35; }
	.web .spoke { stroke: var(--border-gold); stroke-width: 0.8; opacity: 0.28; }
	.web .pulse {
		stroke: var(--primary); stroke-width: 2; stroke-linecap: round; fill: none; stroke-dasharray: 5 200; stroke-dashoffset: 5;
		animation: sweep 7.2s linear infinite; animation-delay: calc(var(--n) * var(--step));
	}
	@keyframes sweep { 0% { stroke-dashoffset: 5; } 12%, 100% { stroke-dashoffset: -100; } }
	.web .ring {
		fill: none; stroke: var(--border-gold); stroke-width: 1; opacity: 0;
		transform-box: fill-box; transform-origin: center; animation: ring 7.2s ease-out infinite;
	}
	.web .r2 { animation-delay: 0.55s; }
	@keyframes ring { 0% { transform: scale(1); opacity: 0.5; } 32%, 100% { transform: scale(2.35); opacity: 0; } }

	.orbit .sale {
		position: absolute; left: 50%; top: 50%; translate: -50% -50%; z-index: 2;
		width: 23cqw; aspect-ratio: 1; padding: 0; border-radius: 50%; outline-offset: 1.1cqw;
	}
	.orbit .sale span { font-size: clamp(0.8rem, 1.6cqw, 1rem); }
	.orbit .sale strong { font-size: clamp(1.9rem, 5cqw, 3.2rem); }

	.nodes { list-style: none; margin: 0; padding: 0; }
	.node { --c: clamp(44px, 5.8cqw, 64px); position: absolute; z-index: 2; width: 0; height: 0; }
	.node .chip { position: absolute; left: 0; top: 0; translate: -50% -50%; width: var(--c); height: var(--c); }
	/* Labels sit clear of the circle: half its width, plus a gap. */
	.node .txt {
		position: absolute; left: 50%; top: calc(var(--c) / 2 + 12px); translate: -50% 0; width: 16cqw;
		display: grid; gap: 2px; justify-items: center; text-align: center; line-height: 1.25;
	}
	.node.upper .txt { top: auto; bottom: calc(var(--c) / 2 + 12px); }
	.txt strong, .lbl strong { color: var(--text); font-size: clamp(0.8rem, 1.6cqw, 1rem); font-weight: 700; letter-spacing: -0.01em; }
	.txt span, .lbl span { color: var(--muted); font-size: clamp(0.7rem, 1.3cqw, 0.86rem); }

	/* ---- Tablet and phone: a trunk with branches ---- */
	.stem { --step: 0.6s; }
	.stem .sale { justify-self: center; z-index: 1; outline-offset: 6px; }
	.tree { --trunk: 50%; --arm: 40px; position: relative; list-style: none; margin: 0; padding: 40px 0 8px; display: grid; gap: 14px; }
	.tree::before {
		content: ''; position: absolute; top: 0; bottom: 0; left: var(--trunk); width: 1px;
		background: linear-gradient(to bottom, var(--border-gold), var(--border-gold) 94%, transparent); opacity: 0.5;
	}
	.tree::after {
		content: ''; position: absolute; top: 0; bottom: 0; left: calc(var(--trunk) - 0.5px); width: 2px; border-radius: 2px; pointer-events: none;
		background-image: linear-gradient(to bottom, transparent, var(--primary), transparent);
		background-repeat: no-repeat; background-size: 100% 120px; background-position: 0 -120px;
		animation: flow 7.2s linear infinite;
	}
	@keyframes flow { to { background-position: 0 calc(100% + 120px); } }

	.tree li { position: relative; display: flex; align-items: center; gap: 14px; width: calc(50% - var(--arm)); }
	.tree li:nth-child(odd) { margin-right: auto; flex-direction: row-reverse; text-align: right; }
	.tree li:nth-child(even) { margin-left: auto; }
	.tree li::after { content: ''; position: absolute; top: 50%; width: var(--arm); height: 1px; background: var(--border-gold); opacity: 0.45; }
	.tree li::before {
		content: ''; position: absolute; top: 50%; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%;
		background-color: var(--border-gold);
		animation: dot 7.2s ease-in-out infinite; animation-delay: calc(var(--n) * var(--step));
	}
	.tree li:nth-child(odd)::after { right: calc(var(--arm) * -1); }
	.tree li:nth-child(odd)::before { right: calc(var(--arm) * -1 - 4.5px); }
	.tree li:nth-child(even)::after { left: calc(var(--arm) * -1); }
	.tree li:nth-child(even)::before { left: calc(var(--arm) * -1 - 4.5px); }
	@keyframes dot {
		0%, 6%, 34%, 100% { background-color: var(--border-gold); scale: 1; }
		10%, 24% { background-color: var(--primary); scale: 1.4; }
	}
	.lbl { display: grid; gap: 1px; min-width: 0; line-height: 1.25; }
	.lbl strong { font-size: 1rem; }
	.lbl span { font-size: 0.86rem; }

	@media (max-width: 559px) {
		.tree { --trunk: 22px; --arm: 34px; }
		.stem .sale { justify-self: stretch; }
		.tree li, .tree li:nth-child(n) { width: auto; margin: 0 0 0 56px; flex-direction: row; text-align: left; }
		.tree li:nth-child(n)::after { left: calc(var(--arm) * -1); right: auto; }
		.tree li:nth-child(n)::before { left: calc(var(--arm) * -1 - 4.5px); right: auto; }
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

	.area { display: grid; gap: 24px; padding-block: 40px; border-top: 1px solid var(--border); }
	@media (min-width: 900px) { .area { grid-template-columns: 240px minmax(0, 1fr); } }
	.features { display: flex; flex-wrap: wrap; gap: 16px; }
	.features .tile { flex: 1 1 230px; }
	.features .tile { padding: 28px; }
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
	.stackbar { display: flex; height: 20px; border-radius: 999px; overflow: hidden; }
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

	/* Offline demo: online, offline, then caught up. */
	.netbar { position: relative; height: 28px; font-weight: 700; }
	.n { position: absolute; left: 0; top: 0; opacity: 0; animation: 12s infinite; }
	.n1 { color: var(--success); animation-name: p1; }
	.n2 { color: var(--danger); animation-name: p2; }
	.n3 { color: var(--success); animation-name: p3; }
	.osale { position: relative; display: flex; justify-content: space-between; gap: 12px; padding: 16px 18px; border-radius: 16px; background: var(--alt); opacity: 0; animation: 12s infinite; }
	.ra { animation-name: rowa; } .rb { animation-name: rowb; } .rc { animation-name: rowc; }
	.osale em { font-style: normal; font-size: 0.85rem; font-weight: 600; }
	.saved { color: var(--warning); animation: savedk 12s infinite; }
	.sent { position: absolute; right: 18px; color: var(--success); opacity: 0; animation: sentk 12s infinite; }
	@keyframes p1 { 0%, 28% { opacity: 1; } 32%, 100% { opacity: 0; } }
	@keyframes p2 { 0%, 28% { opacity: 0; } 32%, 68% { opacity: 1; } 72%, 100% { opacity: 0; } }
	@keyframes p3 { 0%, 68% { opacity: 0; } 72%, 96% { opacity: 1; } 100% { opacity: 0; } }
	@keyframes rowa { 0%, 32% { opacity: 0; } 38%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
	@keyframes rowb { 0%, 40% { opacity: 0; } 46%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
	@keyframes rowc { 0%, 48% { opacity: 0; } 54%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
	@keyframes savedk { 0%, 70% { opacity: 1; } 74%, 100% { opacity: 0; } }
	@keyframes sentk { 0%, 70% { opacity: 0; } 74%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) {
		.n1, .n2, .saved { display: none; }
		.n3, .sent, .osale { opacity: 1; }
	}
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

	/* The orbit's dashed ring crawls as you scroll. */
	.web .path { stroke-dashoffset: calc(var(--p, 0) * 140); }
	/* The sale "lands" as each cycle begins, then the ripple goes out. */
	.orbit .sale { animation: land 7.2s ease-in-out infinite; }
	@keyframes land { 0%, 22%, 100% { scale: 1; } 5% { scale: 1.05; } 14% { scale: 0.99; } }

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
	.track i, .stackbar i { animation: fill 1s var(--ease) backwards; }

	/* Jelly on hover: feature icons and the orbit's nodes. */
	@keyframes squish { 25% { scale: 1.25 0.8; } 45% { scale: 0.88 1.15; } 65% { scale: 1.06 0.96; } 100% { scale: 1; } }
	.icon { transform-origin: 50% 80%; }
	@media (hover: hover) {
		.features .tile { transition: translate 0.3s var(--ease), box-shadow 0.3s var(--ease); }
		.features .tile:hover { translate: 0 -4px; box-shadow: 0 20px 40px -24px var(--glow), 0 0 0 1px var(--border-gold); }
		.features .tile:hover .icon { animation: squish 0.7s var(--ease); }
		.node:hover .chip, .tree li:hover .chip { animation: squish 0.7s var(--ease); }
	}

	/* FAQ */
	summary { transition: color 0.2s var(--ease); }
	summary:hover { color: var(--primary); }
	details[open] > p { animation: fade-up 0.4s var(--ease) both; }
	/* ---- Orbit: the ring turns slowly around the sale ---- */
	@media (min-width: 880px) {
		.orbit { aspect-ratio: 1000 / 760; animation: orbit-spin 120s linear infinite; }
	}
	/* Hovering a node holds the ring still so it can be read. */
	.orbit:has(.node:hover) { animation-play-state: paused; }

	.web .spin { transform-origin: 500px 380px; transform: rotate(var(--spin)); }
	.web .path { transform-origin: 500px 380px; transform: rotate(calc(var(--spin) * -2)); }

	/* Each node sits on the circle at its own angle plus the turn so far. */
	.node {
		left: 50%; top: 50%;
		--t: calc(var(--a) + var(--spin));
		translate: calc(cos(var(--t)) * 25cqw) calc(sin(var(--t)) * 25cqw);
	}
	/* Its label sits just outside the circle, in the direction away from the centre, and stays upright. */
	.node .txt {
		top: 50%;
		translate:
			calc(-50% + cos(var(--t)) * (8cqw + var(--c) / 2 + 8px))
			calc(-50% + sin(var(--t)) * (2.4cqw + var(--c) / 2 + 8px));
	}
	/* Very old browsers cannot do the maths: they get the timeline instead. */
	@supports not (translate: calc(cos(1deg) * 1px)) {
		@media (min-width: 880px) {
			.orbit { display: none; }
			.stem { display: block; }
		}
	}
</style>
