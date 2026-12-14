<script lang="ts">
	const jars = [
		{ how: 'Cash', into: 'Cash drawer', level: 58 },
		{ how: 'Card', into: 'Bank account', level: 80 },
		{ how: 'Mobile wallet', into: 'Wallet', level: 30 }
	];
	const bills = ['Rent', 'Electricity', 'Salaries'];
</script>

<div class="streams" aria-label="Customers pay by cash, card or wallet. Each goes to its own account. Expenses go out and are written down.">
	<p>Customers pay</p>
	<ul>
		{#each jars as j, n (j.how)}
			<li style="--n: {n}; --level: {j.level}%">
				<b>{j.how}</b>
				<span class="jar" aria-hidden="true"><i class="coin"></i><i class="coin late"></i><i class="water"></i></span>
				<small>{j.into}</small>
			</li>
		{/each}
	</ul>
	<p>Money goes out, and each bill is written down</p>
	<div class="out">{#each bills as bill, n (bill)}<span style="--n: {n}">{bill} ↓</span>{/each}</div>
</div>

<style>
	.streams { width: min(720px, 100%); display: grid; gap: 14px; justify-items: center; text-align: center; }
	p { margin: 0; font-weight: 800; }
	ul { width: 100%; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
	li { display: grid; justify-items: center; gap: 8px; }
	.jar { position: relative; overflow: hidden; width: min(100%, 120px); height: 150px; border: 3px solid var(--border-gold); border-top: 0; border-radius: 8px 8px 30px 30px; background: var(--tile); }
	.water { position: absolute; inset: auto 0 0 0; height: var(--level); background: linear-gradient(var(--primary), var(--primary-tint)); animation: pour 6s ease-in-out infinite; animation-delay: calc(var(--n) * 0.5s); }
	.coin { position: absolute; z-index: 1; left: calc(50% - 10px); top: -22px; width: 20px; height: 20px; border-radius: 50%; background: var(--border-gold); animation: coin 1.8s ease-in infinite; animation-delay: calc(var(--n) * 0.5s); }
	.late { animation-delay: calc(var(--n) * 0.5s + 0.9s); }
	small { color: var(--muted); }
	.out { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
	.out span { padding: 8px 16px; border-radius: 999px; background: var(--warning-tint); color: var(--warning); font-weight: 700; animation: leave 2.4s ease-in-out infinite; animation-delay: calc(var(--n) * 0.4s); }
	@keyframes coin { to { top: 140px; } }
	@keyframes pour { 0% { height: 8%; } 60%, 100% { height: var(--level); } }
	@keyframes leave { 50% { translate: 0 8px; } }
	@media (prefers-reduced-motion: reduce) { .water, .out span { animation: none; } .coin { display: none; } }
</style>
