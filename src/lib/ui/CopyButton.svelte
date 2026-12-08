<script lang="ts">
	let { value, label = 'Copy' }: { value: string; label?: string } = $props();
	let feedback = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			feedback = 'Copied';
		} catch {
			feedback = 'Select and copy';
		}
		clearTimeout(timer);
		timer = setTimeout(() => (feedback = null), 1800);
	}

	$effect(() => () => clearTimeout(timer));
</script>

<button type="button" class="btn small copy" class:copied={feedback === 'Copied'} onclick={copy} aria-live="polite">
	{#if feedback === 'Copied'}
		<svg class="tick" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
			<path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	{/if}
	{feedback ?? label}
</button>
