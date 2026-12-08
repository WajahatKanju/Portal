<script lang="ts">
	let { value, label = 'Copy' }: { value: string; label?: string } = $props();
	let feedback = $state<string | null>(null);

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			feedback = 'Copied';
		} catch {
			feedback = 'Select and copy';
		}
		setTimeout(() => (feedback = null), 1800);
	}
</script>

<button type="button" class="btn small" onclick={copy} aria-live="polite">{feedback ?? label}</button>
