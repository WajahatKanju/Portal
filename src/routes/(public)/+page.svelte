<script lang="ts">
	import { appPath } from '../../lib/paths';
	import StatusPill from '../../lib/ui/StatusPill.svelte';
	import { countup } from '../../lib/ui/countup';
	import { reveal } from '../../lib/ui/reveal';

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
			{ icon: '🧾', title: 'Fast billing', text: 'Ring up a sale in seconds, even when the queue is long.', s: 'now' },
			{ icon: '🛍', title: 'Orders', text: 'Take pickup and online orders and follow each one to the end.', s: 'now' },
			{ icon: '🏷', title: 'Prices and offers', text: 'Set a price once and every shop follows it.', s: 'now' },
			{ icon: '👥', title: 'Your customers', text: 'Know who your regulars are and what they like to buy.', s: 'now' }
		] },
		{ id: 'stock', label: 'Stock', blurb: 'Know what you have, what you need and who to buy it from.', items: [
			{ icon: '📦', title: 'Products', text: 'Organise everything you sell into categories, sizes and variations.', s: 'now' },
			{ icon: '📊', title: 'Stock levels', text: 'See what is on the shelf, and get warned before it runs out.', s: 'now' },
			{ icon: '🚚', title: 'Buying from suppliers', text: 'Order from your suppliers and keep track of what you bought.', s: 'now' },
			{ icon: '⏳', title: 'Supplier insights', text: 'See whose stock is about to expire and whose sells the most.', s: 'now' }
		] },
		{ id: 'money', label: 'Money', blurb: 'Every rupee accounted for, without a notebook.', items: [
			{ icon: '💰', title: 'Money accounts', text: 'Cash, bank and wallet balances, all in one place.', s: 'now' },
			{ icon: '💳', title: 'Who paid with what', text: 'See how each customer paid, so the numbers always match.', s: 'now' },
			{ icon: '🧮', title: 'Expenses', text: 'Write down rent, bills and salaries and see where money goes.', s: 'now' },
			{ icon: '🏦', title: 'Online banking', text: 'Connect your bank so your balances update by themselves.', s: 'soon' }
		] },
		{ id: 'know', label: 'Understand', blurb: 'Clear answers, not piles of numbers.', items: [
			{ icon: '🌙', title: 'Daily summary', text: 'Today’s total is already added up when you close.', s: 'now' },
			{ icon: '🏆', title: 'Best sellers', text: 'See what flies off the shelf and what just sits there.', s: 'now' },
			{ icon: '📅', title: 'Busiest days', text: 'Plan your stock and your staff around the days that matter.', s: 'now' }
		] },
		{ id: 'reach', label: 'Reach customers', blurb: 'Stay in touch, and let people find you.', items: [
			{ icon: '💬', title: 'WhatsApp messages', text: 'Message customers from your own shop number.', s: 'now' },
			{ icon: '📱', title: 'More than one number', text: 'Link several WhatsApp numbers, one for each shop if you like.', s: 'now' },
			{ icon: '🌐', title: 'Online storefront', text: 'Choose a look and the pages you want, all from here.', s: 'rolling' },
			{ icon: '🛵', title: 'Deliveries', text: 'Send orders out and follow them to the door.', s: 'soon' }
		] },
		{ id: 'run', label: 'Run it your way', blurb: 'Fits the way you already work.', items: [
			{ icon: '🏪', title: 'Many shops', text: 'Manage every shop you own with one login.', s: 'now' },
			{ icon: '📴', title: 'Works offline', text: 'Keep selling when the internet goes down.', s: 'now' },
			{ icon: '🖥', title: 'Any device', text: 'Use Windows computers, Macs and Android devices.', s: 'now' },
			{ icon: '🔑', title: 'Team sign-ins', text: 'Give each person their own sign-in and set what they can do.', s: 'soon' }
		] }
	];
	let area = $state('sell');
	const current = $derived(areas.find((a) => a.id === area) ?? areas[0]);
	const readyCount = areas.flatMap((a) => a.items).filter((i) => i.s === 'now').length;

	const orbit = ['Selling', 'Orders', 'Products', 'Stock', 'Prices', 'Customers', 'Suppliers', 'Money', 'Expenses', 'Payments', 'Reports', 'WhatsApp'];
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
		{ name: 'Fresh Dairy Co.', note: '⚠ 12 items expiring soon', warn: true },
		{ name: 'Sweet Foods', note: '🏆 Your best seller', warn: false },
		{ name: 'City Wholesale', note: '✓ Always on time', warn: false }
	];
	const regulars = [
		{ name: 'Sana', visits: 14, total: 'Rs 18,400' },
		{ name: 'Bilal', visits: 9, total: 'Rs 11,250' },
		{ name: 'Ayesha', visits: 7, total: 'Rs 8,900' }
	];
	const themes = ['Warm gold', 'Fresh green', 'Clean white'];
	const pages = ['Home', 'Our products', 'About us', 'Contact'];
	const devices = [
		{ icon: '🖥', name: 'Windows computers' },
		{ icon: '💻', name: 'Macs' },
		{ icon: '📱', name: 'Android phones and tablets' }
	];
</script>

<svelte:head><title>Portal · Your whole shop, in your pocket</title></svelte:head>

<div class="land">
	<!-- 1. Hero -->
	<section class="hero3">
		<div class="copy">
			<span class="eyebrow enter" style="--i: 0">Made for shopkeepers</span>
			<h1 class="enter" style="--i: 1">Your whole shop, <em>in your pocket.</em></h1>
			<p class="lead enter" style="--i: 2">
				See today’s sales, what is running low and who ordered what, from your phone, wherever you are.
				No spreadsheets. No adding up at night.
			</p>
			<div class="row enter" style="--i: 3">
				<a class="btn primary" href={appPath('/register')}>Create your account</a>
				<a class="btn" href={appPath('/login')}>Sign in</a>
			</div>
			<p class="hint enter" style="--i: 4">Runs on Windows, Mac and Android, and keeps working even without internet.</p>
		</div>

		<div class="phone enter" style="--i: 2" aria-hidden="true">
			<div class="screen">
				<small>Good morning 👋</small>
				<span class="label">Today’s sales</span>
				<strong class="big" use:countup={{ to: 48250, prefix: 'Rs ' }}>Rs 48,250</strong>
				<div class="mini">
					{#each [30, 45, 38, 60, 52, 78, 90] as h, n (n)}<i style="--h: {h}%; --n: {n}"></i>{/each}
				</div>
				<div class="toast t1">⚠ Cooking oil is running low</div>
				<div class="toast t2">🛍 New order from Sana</div>
			</div>
		</div>
	</section>

	<!-- Everything connected -->
	<section class="sec" aria-labelledby="hub">
		<div class="head" use:reveal>
			<h2 id="hub">One system for your whole business</h2>
			<p class="muted">Selling, stock, money, customers and more all work together, so you never copy a number from one place into another.</p>
		</div>
		<div class="hub" use:reveal aria-hidden="true">
			<div class="ring">
				{#each orbit as name, k (name)}
					<div class="slot" style="--k: {k}"><span class="chip">{name}</span></div>
				{/each}
			</div>
			<div class="core"><strong>Your shop</strong><span>all connected</span></div>
		</div>
		<ul class="chipgrid">{#each orbit as name (name)}<li>{name}</li>{/each}</ul>
		<div class="facts" use:reveal>
			<div class="card fact"><strong use:countup={{ to: readyCount }}>{readyCount}</strong><span class="muted">tools ready for your shop today</span></div>
			<div class="card fact"><strong>Offline</strong><span class="muted">sell even with no internet</span></div>
			<div class="card fact"><strong use:countup={{ to: 3 }}>3</strong><span class="muted">kinds of devices: Windows, Mac and Android</span></div>
		</div>
	</section>

	<!-- 2. A day in your shop -->
	<section class="sec" aria-labelledby="day">
		<div class="head" use:reveal>
			<h2 id="day">A day in your shop</h2>
			<p class="muted">Here is how Portal looks after you from opening to closing.</p>
		</div>
		<ol class="timeline" use:reveal>
			{#each day as item, n (item.time)}
				<li style="--n: {n}">
					<span class="when">{item.time}</span>
					<div class="card"><h3>{item.title}</h3><p class="muted">{item.text}</p></div>
				</li>
			{/each}
		</ol>
	</section>

	<!-- Offline -->
	<section class="sec" aria-labelledby="offline">
		<div class="pair flip">
			<div class="card viz offline" use:reveal>
				<div class="netbar" aria-hidden="true">
					<span class="n n1">● Online</span>
					<span class="n n2">○ No internet</span>
					<span class="n n3">✓ Back online, all caught up</span>
				</div>
				{#each [['Rs 850', 'a'], ['Rs 1,200', 'b'], ['Rs 640', 'c']] as [amt, k] (k)}
					<div class="osale r{k}" aria-hidden="true">
						<span>Sale {amt}</span>
						<em class="saved">Saved on this device</em>
						<em class="sent">Sent ✓</em>
					</div>
				{/each}
				<span class="hint">Illustration</span>
			</div>
			<div class="head left" use:reveal style="--i: 1">
				<StatusPill tone="ok">Ready now</StatusPill>
				<h2 id="offline">Works even when the internet doesn’t</h2>
				<p class="muted">Power cut? Wi-Fi down? Keep selling. Every sale is saved on the counter, and sent to your phone the moment the internet returns. Nothing is ever lost.</p>
			</div>
		</div>
	</section>

	<!-- Everything, by area -->
	<section class="sec" aria-labelledby="all">
		<div class="head" use:reveal>
			<h2 id="all">Everything your shop needs</h2>
			<p class="muted">Pick an area to see what is inside.</p>
		</div>
		<div class="tabs" role="group" aria-label="Areas of your business" use:reveal>
			{#each areas as a (a.id)}
				<button type="button" class="tab" aria-pressed={area === a.id} onclick={() => (area = a.id)}>{a.label}</button>
			{/each}
		</div>
		{#key area}
			<div class="panel">
				<p class="muted blurb">{current.blurb}</p>
				<div class="grid">
					{#each current.items as item, n (item.title)}
						<article class="card item" style="--n: {n}">
							<span class="ico" aria-hidden="true">{item.icon}</span>
							<StatusPill tone={stTone[item.s]}>{stText[item.s]}</StatusPill>
							<h3>{item.title}</h3>
							<p class="muted">{item.text}</p>
						</article>
					{/each}
				</div>
			</div>
		{/key}
	</section>

	<!-- 3. Stock + busiest days -->
	<section class="sec" aria-labelledby="stock">
		<div class="head" use:reveal>
			<StatusPill tone="ok">Ready now</StatusPill>
			<h2 id="stock">Know what’s on the shelf, and what’s selling</h2>
			<p class="muted">Spot what is running low before a customer asks for it, and see which days are your busiest.</p>
		</div>
		<div class="pair">
			<div class="card viz" use:reveal>
				<h3>Your shelves</h3>
				{#each stock as s, n (s.name)}
					<div class="shelf" style="--n: {n}">
						<span>{s.name}</span>
						<div class="track"><i class:low={s.low} style="--v: {s.pct}%"></i></div>
						{#if s.low}<b class="warn">Low</b>{:else}<b class="okc">Good</b>{/if}
					</div>
				{/each}
				<span class="hint">Sample numbers for illustration</span>
			</div>
			<div class="card viz" use:reveal style="--i: 1">
				<h3>Your busiest days</h3>
				<div class="bars">
					{#each week as w, n (w.d)}
						<div class="col" style="--n: {n}">
							<i class:best={w.best} style="--v: {w.v}%"></i>
							<span>{w.d}</span>
						</div>
					{/each}
				</div>
				<span class="hint">Saturdays are best. Time to stock up on Friday.</span>
			</div>
		</div>
	</section>

	<!-- Money -->
	<section class="sec" aria-labelledby="money">
		<div class="head" use:reveal>
			<StatusPill tone="ok">Ready now</StatusPill>
			<h2 id="money">Know where every rupee is</h2>
			<p class="muted">Cash, bank and wallet balances, how customers paid, and what you spent, all in one place.</p>
		</div>
		<div class="grid">
			<div class="card viz" use:reveal>
				<h3>Your money accounts</h3>
				{#each accounts as a (a.name)}
					<div class="acct"><span>{a.name}</span><b use:countup={{ to: a.amount, prefix: 'Rs ' }}>Rs {a.amount.toLocaleString('en-US')}</b></div>
				{/each}
				<div class="row"><StatusPill>Coming soon</StatusPill><span class="hint">Connect your bank</span></div>
			</div>
			<div class="card viz" use:reveal style="--i: 1">
				<h3>How customers paid today</h3>
				<div class="stackbar">
					{#each paid as p, n (p.how)}<i class="seg {p.k}" style="--p: {p.pct}%; --n: {n}"></i>{/each}
				</div>
				<ul class="legend">
					{#each paid as p (p.how)}<li><i class="dotk {p.k}"></i>{p.how}<b>{p.pct}%</b></li>{/each}
				</ul>
				<span class="hint">Sample numbers for illustration</span>
			</div>
			<div class="card viz" use:reveal style="--i: 2">
				<h3>This month’s expenses</h3>
				{#each expenses as [what, amt], n (what)}
					<div class="acct ex" style="--n: {n}"><span>{what}</span><b>{amt}</b></div>
				{/each}
			</div>
		</div>
	</section>

	<!-- Suppliers and customers -->
	<section class="sec" aria-labelledby="people">
		<div class="head" use:reveal>
			<StatusPill tone="ok">Ready now</StatusPill>
			<h2 id="people">Your suppliers and your regulars</h2>
			<p class="muted">Know who to buy from and who to thank.</p>
		</div>
		<div class="pair">
			<div class="card viz" use:reveal>
				<h3>Your suppliers</h3>
				{#each suppliers as sp, n (sp.name)}
					<div class="rowx" style="--n: {n}"><strong>{sp.name}</strong><span class="tag" class:warnt={sp.warn}>{sp.note}</span></div>
				{/each}
			</div>
			<div class="card viz" use:reveal style="--i: 1">
				<h3>Your regulars</h3>
				{#each regulars as c, n (c.name)}
					<div class="rowx" style="--n: {n}">
						<span class="avatar">{c.name[0]}</span>
						<span class="grow"><strong>{c.name}</strong><span class="muted"> · {c.visits} visits</span></span>
						<b>{c.total}</b>
					</div>
				{/each}
			</div>
		</div>
	</section>

	<!-- 4. Team and permissions -->
	<section class="sec" aria-labelledby="team">
		<div class="head" use:reveal>
			<StatusPill>Coming soon</StatusPill>
			<h2 id="team">Your team, your rules</h2>
			<p class="muted">Give each person their own sign-in and decide what they can do. A cashier can sell. Only you change prices.</p>
		</div>
		<div class="card matrix" use:reveal>
			<div class="mrow mhead">
				<span></span>
				{#each roles as r (r)}<b>{r}</b>{/each}
			</div>
			{#each perms as [label, on], n (label)}
				<div class="mrow">
					<span>{label}</span>
					{#each on as v, c (c)}
						<span class="cell" class:yes={v} style="--n: {n * 3 + c}">{v ? '✓' : '–'}</span>
					{/each}
				</div>
			{/each}
		</div>
	</section>

	<!-- 5. Orders -->
	<section class="sec" aria-labelledby="orders">
		<div class="pair">
			<div class="head left" use:reveal>
				<StatusPill tone="ok">Ready now</StatusPill>
				<h2 id="orders">Every order, and every customer kept in the loop</h2>
				<p class="muted">
					See what customers ordered, where each order stands, and tell them when it is ready with a WhatsApp message
					from your own shop numbers (link more than one). Automatic updates are on their way.
				</p>
			</div>
			<div class="card viz" use:reveal style="--i: 1">
				<div class="row spread"><strong>Sana’s order</strong><span class="muted">3 items · Rs 2,850</span></div>
				<div class="stepper">
					{#each steps as step, n (step)}
						<div class="stp" style="--n: {n}"><i>{n + 1}</i><span>{step}</span></div>
					{/each}
				</div>
				<div class="bubble">Hi Sana, your order is ready for pickup! 😊</div>
			</div>
		</div>
	</section>

	<!-- 6. Deliveries -->
	<section class="sec" aria-labelledby="deliveries">
		<div class="pair flip">
			<div class="card viz route" use:reveal>
				<svg viewBox="0 0 320 150" role="img" aria-label="A delivery moving from the shop to a customer">
					<path class="road" d="M30 110 C 90 20, 150 140, 200 70 S 280 40, 292 38" />
					<circle class="from" cx="30" cy="110" r="8" />
					<circle class="to" cx="292" cy="38" r="8" />
				</svg>
				<span class="rider" aria-hidden="true"></span>
				<div class="chips"><span>Packed</span><span>On the way</span><span>Delivered</span></div>
			</div>
			<div class="head left" use:reveal style="--i: 1">
				<StatusPill>Coming soon</StatusPill>
				<h2 id="deliveries">Deliveries you can follow</h2>
				<p class="muted">Send an order out and watch it travel from your shop to your customer’s door, so nobody has to ask “where is it?”</p>
			</div>
		</div>
	</section>

	<!-- Storefront -->
	<section class="sec" aria-labelledby="store">
		<div class="pair">
			<div class="head left" use:reveal>
				<StatusPill tone="warn">Rolling out</StatusPill>
				<h2 id="store">An online shop, if you want one</h2>
				<p class="muted">Choose a look, pick the pages you need, and let customers find you online. It is completely optional, and you run it from the same place as everything else.</p>
			</div>
			<div class="card viz store" use:reveal style="--i: 1" aria-hidden="true">
				<div class="bar"><i></i><i></i><i></i><span>your-shop-name</span></div>
				<div class="themes">
					{#each themes as t, n (t)}<div class="sw" style="--n: {n}"><i class="c{n}"></i><span>{t}</span></div>{/each}
				</div>
				<div class="pchips">{#each pages as p (p)}<span>{p}</span>{/each}</div>
			</div>
		</div>
	</section>

	<!-- 7. Many shops -->
	<section class="sec" aria-labelledby="shops">
		<div class="head" use:reveal>
			<StatusPill tone="ok">Ready now</StatusPill>
			<h2 id="shops">More than one shop? One login.</h2>
			<p class="muted">Switch between your shops with a tap. Each one stays separate and private.</p>
		</div>
		<div class="grid">
			{#each shops as s, n (s.name)}
				<article class="card shopcard" use:reveal style="--i: {n}">
					<strong>{s.name}</strong>
					<StatusPill tone={s.open ? 'ok' : 'neutral'} pulse={s.open}>{s.open ? 'Open' : 'Closed'}</StatusPill>
					<span class="muted">{s.sales}</span>
				</article>
			{/each}
		</div>
	</section>

	<!-- 8. Safe -->
	<section class="sec" aria-labelledby="safe">
		<div class="pair">
			<div class="head left" use:reveal>
				<StatusPill tone="ok">Ready now</StatusPill>
				<h2 id="safe">Only you can open your shop</h2>
				<p class="muted">A quick code from your phone keeps strangers out. Your sales, your stock and your customers stay yours, and no other business can ever see them.</p>
			</div>
			<div class="card viz" use:reveal style="--i: 1">
				<span class="label">Enter the code from your phone</span>
				<div class="code">
					{#each [4, 8, 2, 9, 1, 6] as d, n (n)}<i style="--n: {n}">{d}</i>{/each}
				</div>
				<div class="done">✓ Welcome back</div>
			</div>
		</div>
	</section>

	<!-- Devices -->
	<section class="sec" aria-labelledby="devices">
		<div class="head" use:reveal>
			<h2 id="devices">Use the devices you already have</h2>
			<p class="muted">The same shop and the same numbers, on all of them.</p>
		</div>
		<div class="grid">
			{#each devices as d, n (d.name)}
				<article class="card device" use:reveal style="--i: {n}">
					<span class="dev" style="--n: {n}" aria-hidden="true">{d.icon}</span>
					<strong>{d.name}</strong>
				</article>
			{/each}
		</div>
	</section>

	<!-- 9. Questions -->
	<section class="sec" aria-labelledby="faq">
		<div class="head" use:reveal><h2 id="faq">Questions shopkeepers ask</h2></div>
		<div class="faq" use:reveal>
			{#each faqs as [q, a] (q)}
				<details class="card"><summary>{q}</summary><p class="muted">{a}</p></details>
			{/each}
		</div>
	</section>

	<!-- 10. Closing -->
	<section class="closing card" use:reveal>
		<h2>Come and take a look at your shop</h2>
		<p class="muted">It takes a couple of minutes to get started.</p>
		<div class="row">
			<a class="btn primary" href={appPath('/register')}>Create your account</a>
			<a class="btn" href={appPath('/login')}>Sign in</a>
		</div>
		<p class="hint">
			Want an online storefront as well? That’s optional, and you can add it any time later.
			<a href={appPath('/create-storefront')}>Learn more</a>
		</p>
	</section>
</div>

<style>
	.land { display: grid; gap: 104px; }
	.sec { display: grid; gap: 32px; }
	.head { display: grid; gap: 8px; justify-items: center; text-align: center; max-width: 60ch; margin-inline: auto; }
	.head.left { justify-items: start; text-align: left; margin: 0; }
	.head h2 { font-size: clamp(1.5rem, 3.4vw, 2.2rem); letter-spacing: -0.02em; }
	.pair { display: grid; gap: 24px; align-items: center; }
	@media (min-width: 860px) {
		.pair { grid-template-columns: 1fr 1fr; gap: 48px; }
		.pair.flip > :first-child { order: 2; }
	}
	.viz { gap: 14px; }
	.label { font-size: 0.82rem; font-weight: 600; color: var(--muted); }

	/* hero */
	.hero3 { display: grid; gap: 48px; align-items: center; padding-top: 16px; }
	@media (min-width: 900px) { .hero3 { grid-template-columns: 1.1fr 0.9fr; } }
	.copy { display: grid; gap: 20px; justify-items: start; }
	.eyebrow { padding: 5px 12px; border-radius: 999px; background: var(--primary-tint); color: var(--primary); font-size: 0.8rem; font-weight: 700; }
	h1 em { font-style: normal; color: var(--primary); }
	.lead { max-width: 50ch; font-size: 1.15rem; color: var(--text-2); }
	.phone { justify-self: center; width: min(290px, 100%); padding: 10px; border-radius: 38px; background: var(--elevated); border: 1px solid var(--border); box-shadow: var(--shadow-lift); }
	.screen { position: relative; display: grid; gap: 6px; min-height: 420px; padding: 22px 18px; border-radius: 30px; background: var(--card); overflow: hidden; align-content: start; }
	.big { font-size: 2.1rem; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.mini { display: flex; align-items: flex-end; gap: 6px; height: 90px; margin-top: 12px; }
	.mini i { flex: 1; height: var(--h); border-radius: 6px 6px 2px 2px; background: linear-gradient(var(--primary), var(--primary-tint)); transform-origin: bottom; animation: grow-y 0.9s var(--ease) both; animation-delay: calc(0.5s + var(--n) * 90ms); }
	.toast { position: absolute; left: 14px; right: 14px; padding: 12px 14px; border-radius: 14px; background: var(--elevated); border: 1px solid var(--border-gold); font-size: 0.85rem; font-weight: 600; box-shadow: var(--shadow-lift); opacity: 0; animation: toast-in 0.6s var(--ease) forwards; }
	.t1 { bottom: 72px; animation-delay: 1.8s; }
	.t2 { bottom: 16px; animation-delay: 2.8s; }

	/* day timeline */
	.timeline { list-style: none; margin: 0 auto; padding: 0 0 0 28px; max-width: 680px; display: grid; gap: 20px; position: relative; }
	.timeline::before { content: ''; position: absolute; left: 7px; top: 8px; bottom: 8px; width: 2px; background: var(--border); }
	.timeline li { position: relative; display: grid; gap: 6px; animation: fade-up 0.6s var(--ease) both; animation-delay: calc(0.2s + var(--n) * 0.25s); }
	.timeline li::before { content: ''; position: absolute; left: -27px; top: 6px; width: 12px; height: 12px; border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 4px var(--primary-tint); }
	.when { font-size: 0.8rem; font-weight: 700; color: var(--primary); }

	/* shelves + bars */
	.shelf { display: grid; grid-template-columns: 6.5rem 1fr 3rem; align-items: center; gap: 12px; font-weight: 600; font-size: 0.92rem; }
	.track { height: 12px; border-radius: 999px; background: var(--alt); overflow: hidden; }
	.track i { display: block; width: var(--v); height: 100%; border-radius: 999px; background: var(--success); transform-origin: left; animation: grow-x 1s var(--ease) both; animation-delay: calc(0.3s + var(--n) * 0.12s); }
	.track i.low { background: var(--danger); animation: grow-x 1s var(--ease) both, pulse-ring 1.8s ease-out 1.4s infinite; color: var(--danger); animation-delay: calc(0.3s + var(--n) * 0.12s), 1.4s; }
	.warn { color: var(--danger); } .okc { color: var(--success); }
	.bars { display: flex; align-items: flex-end; gap: 10px; height: 180px; }
	.col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; align-items: center; font-size: 0.78rem; color: var(--muted); }
	.col i { width: 100%; height: var(--v); border-radius: 8px 8px 3px 3px; background: var(--primary-tint); border: 1px solid var(--border-gold); transform-origin: bottom; animation: grow-y 0.9s var(--ease) both; animation-delay: calc(0.2s + var(--n) * 0.1s); }
	.col i.best { background: var(--primary); }

	/* permissions */
	.matrix { max-width: 640px; margin-inline: auto; width: 100%; gap: 6px; }
	.mrow { display: grid; grid-template-columns: 1.6fr repeat(3, 1fr); align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--border-subtle); text-align: center; font-size: 0.92rem; }
	.mrow > :first-child { text-align: left; font-weight: 600; }
	.mhead { font-size: 0.82rem; color: var(--muted); }
	.cell { color: var(--muted); }
	.cell.yes { display: inline-grid; place-items: center; width: 28px; height: 28px; margin-inline: auto; border-radius: 50%; background: var(--success-tint); color: var(--success); font-weight: 800; animation: pop 0.4s ease-out both; animation-delay: calc(0.3s + var(--n) * 70ms); }

	/* order stepper + bubble */
	.stepper { display: grid; grid-template-columns: repeat(4, 1fr); position: relative; margin-block: 10px; }
	.stepper::before, .stepper::after { content: ''; position: absolute; top: 15px; left: 12%; height: 3px; border-radius: 3px; }
	.stepper::before { right: 12%; background: var(--alt); }
	.stepper::after { width: 76%; background: var(--primary); transform-origin: left; animation: grow-x 2.6s var(--ease) 0.4s both; }
	.stp { position: relative; z-index: 1; display: grid; justify-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600; text-align: center; }
	.stp i { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; font-style: normal; font-weight: 800; background: var(--card); border: 2px solid var(--border); animation: lit 0.4s ease-out both; animation-delay: calc(0.4s + var(--n) * 0.8s); }
	.bubble { width: fit-content; max-width: 90%; padding: 12px 16px; border-radius: 16px 16px 16px 4px; background: var(--success-tint); color: var(--text); font-weight: 500; animation: fade-up 0.6s var(--ease) 3.2s both; }

	/* deliveries */
	.route { position: relative; }
	.route svg { width: 100%; height: auto; overflow: visible; }
	.road { fill: none; stroke: var(--border-gold); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 8 8; }
	.from { fill: var(--primary); } .to { fill: var(--success); }
	.rider { position: absolute; left: 0; top: 0; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 6px var(--primary-tint); offset-path: path('M30 110 C 90 20, 150 140, 200 70 S 280 40, 292 38'); animation: ride 5s ease-in-out infinite; }
	.chips { display: flex; justify-content: space-between; gap: 8px; font-size: 0.8rem; font-weight: 600; color: var(--muted); }
	.chips span { padding: 4px 10px; border-radius: 999px; background: var(--alt); }

	/* shops */
	.shopcard { gap: 8px; }

	/* code */
	.code { display: flex; gap: 8px; }
	.code i { flex: 1; display: grid; place-items: center; height: 52px; border-radius: var(--r-control); border: 1px solid var(--border-gold); background: var(--alt); font-style: normal; font-size: 1.4rem; font-weight: 800; animation: pop 0.35s ease-out both; animation-delay: calc(0.3s + var(--n) * 0.25s); }
	.done { color: var(--success); font-weight: 700; animation: fade-up 0.5s var(--ease) 2.2s both; }

	/* faq + closing */
	.faq { display: grid; gap: 12px; max-width: 720px; margin-inline: auto; width: 100%; }
	.faq summary { cursor: pointer; font-weight: 700; }
	.faq details p { margin-top: 10px; }
	.closing { justify-items: center; text-align: center; padding-block: 56px; border-color: var(--border-gold); }
	.closing h2 { font-size: clamp(1.5rem, 3.4vw, 2.1rem); }

	@keyframes grow-x { from { transform: scaleX(0); } }
	@keyframes grow-y { from { transform: scaleY(0); } }
	@keyframes toast-in { from { opacity: 0; transform: translateY(16px) scale(0.96); } to { opacity: 1; transform: none; } }
	@keyframes lit { to { border-color: var(--primary); background: var(--primary); color: var(--on-primary); } }
	@keyframes ride { from { offset-distance: 0%; } to { offset-distance: 100%; } }

	/* ---- scale sections ---- */
	.facts { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
	.fact { text-align: center; justify-items: center; gap: 4px; }
	.fact strong { font-size: 2.2rem; letter-spacing: -0.03em; color: var(--primary); font-variant-numeric: tabular-nums; }

	/* orbit */
	.hub { position: relative; display: none; width: min(100%, 560px); aspect-ratio: 1; margin-inline: auto; container-type: inline-size; --r: 38cqi; }
	@media (min-width: 640px) { .hub { display: block; } }
	.ring { position: absolute; inset: 0; animation: spin 80s linear infinite; }
	.hub:hover .ring, .hub:hover .chip { animation-play-state: paused; }
	.slot { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform: rotate(calc(var(--k) * 30deg)) translateY(calc(var(--r) * -1)); }
	.chip { position: absolute; translate: -50% -50%; transform: rotate(calc(var(--k) * -30deg)); white-space: nowrap; padding: 8px 16px; border-radius: 999px; background: var(--card); border: 1px solid var(--border-gold); font-weight: 700; font-size: 0.85rem; box-shadow: var(--shadow-lift); animation: unspin 80s linear infinite; }
	.core { position: absolute; inset: 31%; display: grid; place-content: center; text-align: center; gap: 2px; border-radius: 50%; background: radial-gradient(circle, var(--primary-tint), var(--card)); border: 1px solid var(--border-gold); animation: pulse-ring 3s ease-out infinite; color: var(--primary); }
	.core span { font-size: 0.78rem; color: var(--muted); }
	.chipgrid { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
	.chipgrid li { padding: 8px 14px; border-radius: 999px; background: var(--card); border: 1px solid var(--border-gold); font-weight: 700; font-size: 0.85rem; }
	@media (min-width: 640px) { .chipgrid { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); } }
	@keyframes spin { to { rotate: 360deg; } }
	@keyframes unspin { to { rotate: -360deg; } }

	/* offline demo */
	.offline { min-height: 250px; align-content: start; }
	.netbar { position: relative; height: 28px; font-weight: 700; }
	.n { position: absolute; left: 0; top: 0; opacity: 0; animation-duration: 12s; animation-iteration-count: infinite; }
	.n1 { color: var(--success); animation-name: p1; }
	.n2 { color: var(--danger); animation-name: p2; }
	.n3 { color: var(--success); animation-name: p3; }
	.osale { position: relative; display: flex; justify-content: space-between; gap: 12px; padding: 12px 14px; border-radius: var(--r-control); background: var(--alt); border: 1px solid var(--border-subtle); opacity: 0; animation-duration: 12s; animation-iteration-count: infinite; }
	.ra { animation-name: rowa; } .rb { animation-name: rowb; } .rc { animation-name: rowc; }
	.osale em { font-style: normal; font-size: 0.8rem; font-weight: 600; }
	.saved { color: var(--warning); animation: savedk 12s infinite; }
	.sent { position: absolute; right: 14px; color: var(--success); opacity: 0; animation: sentk 12s infinite; }
	@keyframes p1 { 0%, 28% { opacity: 1; } 32%, 100% { opacity: 0; } }
	@keyframes p2 { 0%, 28% { opacity: 0; } 32%, 68% { opacity: 1; } 72%, 100% { opacity: 0; } }
	@keyframes p3 { 0%, 68% { opacity: 0; } 72%, 96% { opacity: 1; } 100% { opacity: 0; } }
	@keyframes rowa { 0%, 32% { opacity: 0; translate: 0 8px; } 38%, 92% { opacity: 1; translate: 0 0; } 97%, 100% { opacity: 0; } }
	@keyframes rowb { 0%, 40% { opacity: 0; translate: 0 8px; } 46%, 92% { opacity: 1; translate: 0 0; } 97%, 100% { opacity: 0; } }
	@keyframes rowc { 0%, 48% { opacity: 0; translate: 0 8px; } 54%, 92% { opacity: 1; translate: 0 0; } 97%, 100% { opacity: 0; } }
	@keyframes savedk { 0%, 70% { opacity: 1; } 74%, 100% { opacity: 0; } }
	@keyframes sentk { 0%, 70% { opacity: 0; } 74%, 92% { opacity: 1; } 97%, 100% { opacity: 0; } }
	@media (prefers-reduced-motion: reduce) {
		.n1, .n2, .saved { display: none; }
		.n3, .sent, .osale { opacity: 1; }
	}

	/* area explorer */
	.tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
	.tab { padding: 9px 18px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: var(--text-2); font: inherit; font-weight: 700; cursor: pointer; transition: background 0.2s, color 0.2s, border-color 0.2s; }
	.tab:hover { border-color: var(--border-gold); }
	.tab[aria-pressed='true'] { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
	.panel { display: grid; gap: 20px; }
	.blurb { text-align: center; }
	.item { gap: 10px; animation: fade-up 0.5s var(--ease) both; animation-delay: calc(var(--n) * 80ms); }
	.ico { font-size: 1.7rem; line-height: 1; }

	/* money */
	.acct { display: flex; justify-content: space-between; gap: 12px; padding: 12px 14px; border-radius: var(--r-control); background: var(--alt); border: 1px solid var(--border-subtle); font-variant-numeric: tabular-nums; }
	.ex { animation: fade-up 0.5s var(--ease) both; animation-delay: calc(0.2s + var(--n) * 0.15s); }
	.stackbar { display: flex; height: 24px; border-radius: 999px; overflow: hidden; background: var(--alt); }
	.seg { width: var(--p); transform-origin: left; animation: grow-x 1s var(--ease) both; animation-delay: calc(0.2s + var(--n) * 0.25s); }
	.seg.a, .dotk.a { background: var(--primary); } .seg.b, .dotk.b { background: var(--success); } .seg.c, .dotk.c { background: var(--warning); }
	.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
	.legend li { display: flex; align-items: center; gap: 10px; }
	.legend b { margin-left: auto; }
	.dotk { width: 10px; height: 10px; border-radius: 50%; }

	/* suppliers + regulars */
	.rowx { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: var(--r-control); background: var(--alt); border: 1px solid var(--border-subtle); flex-wrap: wrap; animation: fade-up 0.5s var(--ease) both; animation-delay: calc(0.2s + var(--n) * 0.15s); }
	.grow { flex: 1; min-width: 0; }
	.tag { margin-left: auto; padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; background: var(--success-tint); color: var(--success); }
	.tag.warnt { background: var(--warning-tint); color: var(--warning); }
	.avatar { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--primary-tint); color: var(--primary); font-weight: 800; }

	/* storefront */
	.store .bar { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 999px; background: var(--alt); }
	.store .bar i { width: 9px; height: 9px; border-radius: 50%; background: var(--border); }
	.store .bar span { margin-left: 8px; font-size: 0.8rem; color: var(--muted); }
	.themes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
	.sw { display: grid; gap: 6px; padding: 8px; border-radius: var(--r-control); border: 2px solid var(--border); font-size: 0.78rem; font-weight: 600; text-align: center; animation: pick 9s infinite; animation-delay: calc(var(--n) * 3s); }
	.sw i { display: block; height: 64px; border-radius: 8px; }
	.c0 { background: linear-gradient(135deg, #c9a227, #3a2f14); } .c1 { background: linear-gradient(135deg, #7cae7a, #1f3a24); } .c2 { background: linear-gradient(135deg, #f5f1e6, #cfc7b3); }
	.pchips { display: flex; flex-wrap: wrap; gap: 8px; }
	.pchips span { padding: 5px 12px; border-radius: 999px; background: var(--alt); font-size: 0.8rem; font-weight: 600; }
	@keyframes pick { 0%, 30% { border-color: var(--primary); box-shadow: 0 0 0 4px var(--primary-tint); } 34%, 100% { border-color: var(--border); box-shadow: none; } }

	/* devices */
	.device { justify-items: center; text-align: center; padding-block: 36px; }
	.dev { font-size: 3rem; line-height: 1; animation: bob 4s ease-in-out infinite; animation-delay: calc(var(--n) * 0.6s); }
	@keyframes bob { 50% { translate: 0 -8px; } }
</style>
