<script lang="ts">
	let { name }: { name: string } = $props();
	const paths: Record<string, string> = {
		scan: 'M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4M7 9v6m3-6v6m4-6v6m3-6v6',
		tag: 'M3 12V4h8l10 10-8 8L3 12Zm5-4h.01',
		wallet: 'M3 7h16a2 2 0 0 1 2 2v10H3V5h13M16 14h.01',
		check: 'M4 12l5 5L20 6',
		receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6',
		bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 5h4',
		truck: 'M2 6h11v11H2V6Zm11 4h5l3 3v4h-8M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
		box: 'M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0l9 4 9-4M12 11v10'
	};
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>

<style>
	svg { width: 28px; height: 28px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
</style>
