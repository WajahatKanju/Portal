<script lang="ts">
	import { appPath } from '../../lib/paths';
	import StatusPill from '../../lib/ui/StatusPill.svelte';
	import { countup } from '../../lib/ui/countup';
	import { reveal } from '../../lib/ui/reveal';
	import { gate } from '../../lib/ui/gate';
	import '../../lib/ui/orbit.css';
	import '../../lib/landing/landing.css';
	import { counterSteps, restockSteps } from '../../lib/landing/story';
	import { day, roles, perms, steps, shops, faqs, stock, week, accounts, paid, expenses, suppliers, regulars, themes, pages, devices, readyCount } from '../../lib/landing/data';
	import SectionHead from '../../lib/landing/SectionHead.svelte';
	import LandingIcon from '../../lib/landing/LandingIcon.svelte';
	import Hero from '../../lib/landing/Hero.svelte';
	import JumpBar from '../../lib/landing/JumpBar.svelte';
	import Supermarket from '../../lib/landing/Supermarket.svelte';
	import QuestionMenu from '../../lib/landing/QuestionMenu.svelte';
	import SaleStory from '../../lib/landing/SaleStory.svelte';
	import OldWayNewWay from '../../lib/landing/OldWayNewWay.svelte';
	import DayArc from '../../lib/landing/DayArc.svelte';
	import StepFlow from '../../lib/landing/StepFlow.svelte';
	import CatchUp from '../../lib/landing/CatchUp.svelte';
	import SyncSim from '../../lib/landing/SyncSim.svelte';
	import WholeSystem from '../../lib/landing/WholeSystem.svelte';
	import Capabilities from '../../lib/landing/Capabilities.svelte';
	import MoneyStreams from '../../lib/landing/MoneyStreams.svelte';
	import MoneyFlow from '../../lib/landing/MoneyFlow.svelte';
	import OnlineShop from '../../lib/landing/OnlineShop.svelte';
	import CustomerApp from '../../lib/landing/CustomerApp.svelte';
	import ShopsToPhone from '../../lib/landing/ShopsToPhone.svelte';
	import Safety from '../../lib/landing/Safety.svelte';
	import Assistant from '../../lib/landing/Assistant.svelte';
	import Proof from '../../lib/landing/Proof.svelte';
</script>

<svelte:head><title>Portal · Your whole shop, in your pocket</title></svelte:head>

<div class="land" use:gate>
	<JumpBar />
	<div class="scrollbar" aria-hidden="true"></div>

	<Hero />

	<section class="band alt" aria-labelledby="market">
		<SectionHead id="market" title="Big enough for a supermarket" lead="Many counters, long queues, thousands of orders. Partner with us." />
		<Supermarket />
	</section>

	<section class="band" aria-labelledby="start">
		<SectionHead id="start" title="What do you want to know?" lead="Tap a question to go straight to the answer." />
		<QuestionMenu />
	</section>

	<section class="band alt" aria-labelledby="hub">
		<SectionHead id="hub" title="One system for your whole business" lead="Scroll, and watch a single sale reach every part of your shop." />
		<SaleStory />
		<div class="wrap hub2">
			<div class="facts" use:reveal>
				<p><strong use:countup={{ to: readyCount }}>{readyCount}</strong><span>tools ready for your shop today</span></p>
				<p><strong>Any</strong><span>number of counters and branches, always in step</span></p>
				<p><strong use:countup={{ to: 3 }}>3</strong><span>kinds of devices: Windows, Mac and Android</span></p>
			</div>
		</div>
	</section>

	<section class="band" aria-labelledby="change">
		<SectionHead id="change" title="Less notebook. Less guessing." lead="What changes in your shop, in plain words." />
		<OldWayNewWay />
	</section>

	<section class="band" aria-labelledby="day">
		<SectionHead id="day" title="A day in your shop" lead="Here is how Portal looks after you from opening to closing." />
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
		<SectionHead id="counter" title="Easy for your cashier" lead="Four steps from the shelf to the next customer." />
		<StepFlow steps={counterSteps} note="Fast enough for a long queue." />
	</section>

	<section class="band alt" aria-labelledby="offline">
		<SectionHead id="offline" title="Many counters. Many branches. Always in step." lead="Watch what happens when a branch loses the internet. It keeps selling, its counters keep talking, and everything settles on its own once the connection returns." status="now" />
		<CatchUp />
		<SyncSim />
	</section>

	<section class="band" aria-labelledby="all">
		<SectionHead id="all" title="Everything your shop needs" lead="Three layers that work as one, and an honest list of what you can use today." />
		<WholeSystem />
		<Capabilities />
	</section>

	<section class="band alt" aria-labelledby="stock">
		<SectionHead id="stock" title="Know what’s on the shelf, and what’s selling" lead="Spot what is running low before a customer asks for it, and see which days are your busiest." status="now" />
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
		<SectionHead id="restock" title="Never say “sorry, it’s finished”" lead="How your shelf stays full, round after round." />
		<StepFlow steps={restockSteps} note="Then it starts again with the next sale." />
	</section>

	<section class="band" aria-labelledby="money">
		<SectionHead id="money" title="Know where every rupee is" lead="Cash, bank and wallet balances, how customers paid, and what you spent, all in one place." status="now" />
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
		<SectionHead id="left" title="What is left at the end of the day?" lead="Sales, minus what you paid out." />
		<MoneyFlow />
	</section>

	<section class="band alt" aria-labelledby="people">
		<SectionHead id="people" title="Buying from suppliers, double-checked" lead="Order, receive, check the bill, pay. Every step is recorded, and a bill that doesn’t match what arrived is flagged before you pay it." status="now" />
		<div class="wrap tile buyflow" use:reveal>
			<ol>
				{#each [['Order sent', 'truck'], ['Goods arrive', 'box'], ['Bill checked', 'calc'], ['Paid', 'wallet']] as [label, ic], n (label)}
					<li style="--n: {n}"><span class="chip"><LandingIcon name={ic} /></span>{label}</li>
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
		<SectionHead id="team" title="Your team, your rules" lead="Give each person their own sign-in and decide what they can do. A cashier can sell. Only you change prices." status="now" />
		<div class="wrap narrow tile scroll-x" use:reveal>
			<table>
				<thead>
					<tr><th scope="col">What they can do</th>{#each roles as r (r)}<th scope="col">{r}</th>{/each}</tr>
				</thead>
				<tbody>
					{#each perms as [label, allowed] (label)}
						<tr>
							<th scope="row">{label}</th>
							{#each allowed as v, c (c)}
								<td class:good={v}>{v ? '✓' : '–'}<span class="sr-only">{v ? 'Allowed' : 'Not allowed'}</span></td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="band alt" aria-labelledby="orders">
		<SectionHead id="orders" title="Every order, and every customer kept in the loop" lead="See what customers ordered, where each order stands, and tell them when it is ready with a WhatsApp message from your own shop numbers (link more than one). Automatic updates are on their way." status="now" />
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
		<SectionHead id="deliveries" title="Deliveries you can follow" lead="Send an order out and watch it travel from your shop to your customer’s door, so nobody has to ask “where is it?”" status="soon" />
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
		<SectionHead id="store" title="Put your shop online" lead="Your shop can have its own online home. A customer app is coming, so people can find it, see what you sell and talk to you. Going online is your choice." status="rolling" />
		<OnlineShop />
		<div class="wrap narrow tile" use:reveal aria-hidden="true">
			<div class="address">your-shop-name</div>
			<div class="swatches">
				{#each themes as t, n (t)}<div><i class="c{n}"></i>{t}</div>{/each}
			</div>
			<div class="pagechips">{#each pages as pg (pg)}<span>{pg}</span>{/each}</div>
		</div>
	</section>

	<section class="band" aria-labelledby="capp">
		<SectionHead id="capp" title="An app for your customers" lead="Soon, people nearby can find your shop, see what you have and talk to you." status="soon" />
		<CustomerApp />
	</section>

	<section class="band" aria-labelledby="shops">
		<SectionHead id="shops" title="More than one shop? One login." lead="Switch between your shops with a tap. Each one stays separate and private." status="now" />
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

	<Safety />
	<Assistant />
	<Proof />

	<section class="band" aria-labelledby="devices">
		<SectionHead id="devices" title="Use the devices you already have" lead="The same shop and the same numbers, on all of them." />
		<div class="wrap three">
			{#each devices as d, n (d.name)}
				<article class="tile center" use:reveal style="--i: {n}">
					<LandingIcon name={d.icon} />
					<h3>{d.name}</h3>
				</article>
			{/each}
		</div>
	</section>

	<section class="band alt" aria-labelledby="faq">
		<SectionHead id="faq" title="Questions shopkeepers ask" lead="Straight answers." />
		<div class="wrap narrow">
			{#each faqs as [q, a] (q)}
				<details><summary>{q}</summary><p class="muted">{a}</p></details>
			{/each}
		</div>
	</section>

	<section class="band closing" aria-labelledby="closing">
		<SectionHead id="closing" title="Come and take a look at your shop" lead="It takes a couple of minutes to get started." />
		<div class="actions">
			<a class="btn primary pill" href={appPath('/register')}>Create your account</a>
			<a class="btn pill" href={appPath('/login')}>Sign in</a>
			<a class="btn pill" href={appPath('/download')}>Download for Windows</a>
		</div>
		<p class="note">
			Want an online storefront as well? That’s optional, and you can add it any time later.
			<a href={appPath('/create-storefront')}>Learn more</a>
		</p>
	</section>
</div>

<style>
	.hub2 { gap: 0; justify-items: stretch; }
	.facts { display: grid; grid-template-columns: 1fr; padding-top: 40px; border-top: 1px solid var(--border-subtle); text-align: center; }
	.facts p { display: grid; justify-items: center; gap: 6px; padding: 16px 24px; margin: 0; color: var(--muted); font-size: 0.92rem; }
	.facts p + p { border-top: 1px solid var(--border-subtle); }
	.facts strong { font-size: clamp(2.6rem, 5vw, 3.5rem); line-height: 1.1; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; color: var(--primary); }
	@media (min-width: 760px) {
		.facts { grid-template-columns: repeat(3, 1fr); }
		.facts p + p { border-top: 0; border-left: 1px solid var(--border-subtle); }
	}

	.when { font-size: 1.6rem; font-weight: 800; color: var(--primary); letter-spacing: -0.02em; }

	.shelf { display: grid; grid-template-columns: minmax(4.5rem, 6.5rem) 1fr 3rem; align-items: center; gap: 12px; font-weight: 600; }
	@media (max-width: 380px) { .shelf { grid-template-columns: 4.2rem 1fr 2.6rem; gap: 8px; font-size: 0.9rem; } }

	.key { display: inline-block; width: 10px; height: 10px; margin-right: 10px; border-radius: 50%; }
	.key.a { background: var(--primary); } .key.b { background: var(--success); } .key.c { background: var(--warning); }
	.donut { position: relative; width: min(200px, 100%); aspect-ratio: 1; justify-self: center; border-radius: 50%; background: radial-gradient(circle, var(--tile) 56%, transparent 57%), conic-gradient(var(--primary) 0 var(--cut1), var(--success) 0 var(--cut2), var(--warning) 0); animation: spinin 1.2s var(--ease) backwards; }
	.donut span { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 700; color: var(--muted); }
	@keyframes spinin { from { transform: rotate(-90deg) scale(0.8); opacity: 0; } }

	.scroll-x { overflow-x: auto; }
	table { width: 100%; min-width: 360px; border-collapse: collapse; text-align: center; }
	th, td { padding: 14px 4px; border-bottom: 1px solid var(--border-subtle); }
	th:first-child { text-align: left; }
	thead th { font-size: 0.85rem; color: var(--muted); }
	td { color: var(--muted); }
	td.good { color: var(--success); font-size: 1.2rem; }

	.stepper { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; font-size: 0.8rem; font-weight: 600; }
	.stepper li { display: grid; justify-items: center; gap: 8px; }
	.stepper i { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--border); font-style: normal; animation: lit 0.4s ease-out both; animation-delay: calc(0.4s + var(--n) * 0.8s); }
	@keyframes lit { to { border-color: var(--primary); background: var(--primary); color: var(--on-primary); } }
	.bubble { width: fit-content; max-width: 100%; margin: 0; padding: 14px 18px; border-radius: 20px 20px 20px 6px; background: var(--success-tint); }

	.route svg { width: 100%; height: auto; }
	.road { fill: none; stroke: var(--border-gold); stroke-width: 2.5; stroke-dasharray: 7 7; }
	.from { fill: var(--primary); } .to { fill: var(--success); }
	.rider { fill: var(--text); offset-path: path('M30 110 C 90 20, 150 140, 200 70 S 280 40, 292 38'); animation: ride 5s ease-in-out infinite; }
	@keyframes ride { from { offset-distance: 0%; } to { offset-distance: 100%; } }
	.stages { color: var(--muted); font-weight: 600; font-size: 0.85rem; }

	.address { padding: 10px 18px; border-radius: 999px; background: var(--alt); color: var(--muted); font-size: 0.85rem; }
	.swatches { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-size: 0.85rem; font-weight: 600; text-align: center; }
	.swatches i { display: block; height: 120px; margin-bottom: 8px; border-radius: 16px; }
	@media (max-width: 480px) { .swatches i { height: 80px; } }
	.c0 { background: linear-gradient(135deg, #c9a227, #3a2f14); } .c1 { background: linear-gradient(135deg, #7cae7a, #1f3a24); } .c2 { background: linear-gradient(135deg, #f5f1e6, #cfc7b3); }
	.pagechips { display: flex; flex-wrap: wrap; gap: 8px; }
	.pagechips span { padding: 6px 14px; border-radius: 999px; background: var(--alt); font-size: 0.85rem; font-weight: 600; }

	details { border-bottom: 1px solid var(--border); }
	summary { cursor: pointer; padding-block: 22px; font-size: 1.15rem; font-weight: 700; transition: color 0.2s var(--ease); }
	summary:hover { color: var(--primary); }
	summary:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; border-radius: 6px; }
	details p { padding-bottom: 22px; }
	details[open] > p { animation: fade-up 0.4s var(--ease) both; }

	@media (prefers-reduced-motion: reduce) { .donut { animation: none; } }
</style>
