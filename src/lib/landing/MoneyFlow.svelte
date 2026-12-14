<script lang="ts">
	import { dayMoney, moneyLeft } from './story';

	const rows = [
		{ label: 'You sold', amount: dayMoney.sales, sign: '', tone: 'in' },
		{ label: 'Paid suppliers', amount: dayMoney.suppliers, sign: '− ', tone: 'out' },
		{ label: 'Shop expenses', amount: dayMoney.expenses, sign: '− ', tone: 'out' },
		{ label: 'Left for you', amount: moneyLeft(dayMoney), sign: '= ', tone: 'left' }
	];
</script>

<div class="money">
	<ul>
		{#each rows as r (r.label)}
			<li class={r.tone}>
				<span>{r.label}</span>
				<strong>{r.sign}Rs {r.amount.toLocaleString('en-US')}</strong>
				<i aria-hidden="true"><em style="width: {(r.amount / dayMoney.sales) * 100}%"></em></i>
			</li>
		{/each}
	</ul>
	<small>Sample numbers for illustration</small>
</div>

<style>
	.money { width: min(720px, 100%); display: grid; gap: 14px; padding: clamp(22px, 3vw, 36px); border-radius: 28px; background: var(--tile); }
	ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
	li { display: grid; grid-template-columns: 1fr auto; gap: 8px; font-size: 1.1rem; font-weight: 700; font-variant-numeric: tabular-nums; }
	i { grid-column: 1 / -1; height: 14px; border-radius: 999px; background: var(--alt); overflow: hidden; }
	em { display: block; height: 100%; border-radius: inherit; background: var(--primary); }
	.out em { background: var(--warning); }
	.left { padding-top: 16px; border-top: 2px dashed var(--border); font-size: 1.4rem; color: var(--success); }
	.left em { background: var(--success); }
	small { color: var(--muted); }
</style>
