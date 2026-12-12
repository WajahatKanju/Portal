<script lang="ts">
	const pages: { path: string; title: string; what: string; who: string }[] = [
		{
			path: '/',
			title: 'Home / Sign in',
			what: 'Entry point. If you have a session you are redirected to your shops. Otherwise you see the sign-in form.',
			who: 'Anyone visiting the portal for the first time.'
		},
		{
			path: '/login',
			title: 'Sign in',
			what: 'Enter your phone number and password. If your account has MFA enabled you also enter a 6-digit authenticator code. After signing in you get a session cookie (__Host-iam-session) and are sent to /shops.',
			who: 'Shop owners and staff signing into the portal.'
		},
		{
			path: '/shops',
			title: 'My shops',
			what: 'Lists every shop this business has on Platform. Shows the shop name, status (active / …), a search box and a "New storefront" button. Click a shop to open its detail page.',
			who: 'Signed-in owners seeing all shops in their business.'
		},
		{
			path: '/shops/[id]',
			title: 'Shop detail',
			what: 'For one shop: get a claim code to link a POS computer, see linked POS computers and revoke them, and open the Live sales monitor (real-time WebSocket feed of recent sales, totals and WhatsApp message notifications).',
			who: 'Owner managing one shop and watching its live POS activity.'
		},
		{
			path: '/dashboard/[shopId]',
			title: 'Shop dashboard',
			what: 'Shows whether the POS is linked, the storefront address (with copy + open buttons), and auto-refreshes shop status every 15 seconds. Lets you rename the shop or remove it from this browser.',
			who: 'Owner checking at a glance whether a shop’s POS is online and what its storefront URL is.'
		},
		{
			path: '/messages',
			title: 'Messages',
			what: 'Queue a WhatsApp / manual message through any connected sender. Shows recent message IDs queued from this browser with a "Check status" button. Message status (queued / sent / delivered / failed / dead) comes from the Messaging service.',
			who: 'Owner sending one-off messages to customers from the portal.'
		},
		{
			path: '/account',
			title: 'Account',
			what: 'Account settings: email, recovery code, MFA setup. Protected pages — you must be signed in.',
			who: 'Signed-in owner managing their own account.'
		},
		{
			path: '/create-storefront',
			title: 'Create storefront',
			what: 'Create a new storefront for a shop. Requires a signed-in session with MFA assurance.',
			who: 'Owner setting up a new online storefront.'
		},
		{
			path: '/register',
			title: 'Register',
			what: 'Create a new owner account. Phone number + password + optional recovery setup.',
			who: 'New business owner joining the platform.'
		},
		{
			path: '/recover',
			title: 'Recover',
			what: 'Account recovery: reset password via WhatsApp code or verified email + recovery code.',
			who: 'Owner who lost access to their account.'
		}
	];
</script>

<svelte:head><title>Portal guide · Portal</title></svelte:head>

<header class="row spread enter">
	<div>
		<h2>Portal guide</h2>
		<p class="muted">What each page does, and who it is for.</p>
	</div>
</header>

<section class="card enter" style="--i: 1">
	<h3>Pages at a glance</h3>
	<table class="guide-table">
		<thead>
			<tr><th>Page</th><th>Title</th><th>What it does</th><th>For whom</th></tr>
		</thead>
		<tbody>
			{#each pages as p}
				<tr>
					<td><code>{p.path}</code></td>
					<td>{p.title}</td>
					<td>{p.what}</td>
					<td>{p.who}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<section class="card enter" style="--i: 2">
	<h3>How data flows</h3>
	<ul class="checklist">
		<li>The portal holds <strong>no database</strong> and no login state. Every call goes through the edge (Caddy) to IAM, Platform or Sync.</li>
		<li>Your IAM cookie (__Host-iam-session) is forwarded by the portal’s server to the edge, which turns it into the principal Platform and Sync check.</li>
		<li>Live sales come over a WebSocket from Sync’s monitor socket (/v1/sync/monitor/ws), gated by Platform’s monitor-access check (MFA + shop in session).</li>
		<li>Messages you queue on /messages go to server/messaging (POST /v1/owner/messages) and are delivered by the background messaging worker.</li>
	</ul>
</section>

<section class="card enter" style="--i: 3">
	<h3>What the portal does <em>not</em> have yet</h3>
	<ul class="checklist">
		<li>Sales charts / revenue-over-time analytics</li>
		<li>Inventory management UI</li>
		<li>Order management UI</li>
		<li>Staff/employee management UI</li>
		<li>WhatsApp business settings UI</li>
		<li>Financial reporting</li>
	</ul>
	<p class="muted hint">If you were promised dashboards with charts or inventory, those are not yet implemented. What is live: shop linking, POS claim codes, linked computers, live sales monitor, and messaging.</p>
</section>

<style>
	.sr-only {
		position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0;
		overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
	}
	.guide-table {
		width: 100%; border-collapse: collapse; font-size: 0.9rem;
	}
	.guide-table th {
		text-align: left; padding: 8px 12px; border-bottom: 1px solid var(--border-subtle); color: var(--text-muted);
	}
	.guide-table td {
		padding: 8px 12px; border-bottom: 1px solid var(--border-faint); vertical-align: top;
	}
	.guide-table tr:hover { background: var(--alt); }
	.checklist li { transition: color 0.3s; }
	.checklist li.done { color: var(--text); }
	.empty-mark { color: var(--primary); font-size: 2.4rem; animation: float 3s ease-in-out infinite; }
	@keyframes float { 50% { transform: translateY(-8px) rotate(12deg); } }
</style>
