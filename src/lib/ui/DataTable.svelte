<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';

	type Column = {
		key: string;
		label: string;
		num?: boolean;
		value?: (row: T) => unknown;
	};

	let {
		columns,
		rows,
		rowKey,
		cell,
		caption
	}: {
		columns: Column[];
		rows: T[];
		rowKey: (row: T) => string;
		/** Custom cell content. Receives the row, the column and the computed value. */
		cell?: Snippet<[T, Column, unknown]>;
		caption?: string;
	} = $props();

	const valueOf = (row: T, col: Column) =>
		col.value ? col.value(row) : (row as Record<string, unknown>)[col.key];
</script>

<div class="wrap">
	<table>
		{#if caption}<caption class="sr-only">{caption}</caption>{/if}
		<thead>
			<tr>
				{#each columns as col (col.key)}
					<th scope="col" class:num={col.num}>{col.label}</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (rowKey(row))}
				<tr>
					{#each columns as col (col.key)}
						{@const value = valueOf(row, col)}
						<td class:num={col.num} data-label={col.label}>
							{#if cell}{@render cell(row, col, value)}{:else}{value ?? '—'}{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.wrap {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92rem;
	}
	th,
	td {
		padding: 12px 14px;
		text-align: left;
		vertical-align: middle;
		border-bottom: 1px solid var(--border-subtle);
	}
	th {
		position: sticky;
		top: 0;
		white-space: nowrap;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
		background: var(--card);
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	tbody tr {
		transition: background var(--dur-fast);
	}
	tbody tr:hover {
		background: var(--alt);
	}
	tbody tr:last-child td {
		border-bottom: 0;
	}

	/* Phones: each row becomes a small card, the label sits in front of the value. */
	@media (max-width: 640px) {
		thead {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
		}
		tr {
			display: grid;
			gap: 4px;
			padding: 12px 0;
			border-bottom: 1px solid var(--border-subtle);
		}
		td {
			display: flex;
			justify-content: space-between;
			gap: var(--space-4);
			padding: 2px 0;
			border: 0;
			text-align: right;
		}
		td::before {
			content: attr(data-label);
			font-size: 0.8rem;
			font-weight: 600;
			color: var(--muted);
			text-align: left;
		}
	}
</style>
