<script lang="ts">
	import type { IconName } from '../pages';

	let { name }: { name: IconName } = $props();

	const paths: Record<IconName, string> = {
		shop: 'M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Zm7 10v-5h4v5',
		chart: 'M4 20V10m6 10V4m6 16v-7m4 7H3',
		more: 'M5 12h.01M12 12h.01M19 12h.01',
		box: 'M12 3 4 7v10l8 4 8-4V7l-8-4ZM4 7l8 4 8-4M12 11v10',
		chat: 'M4 5h16v11H9l-5 4V5Zm4 4h8m-8 3h5',
		plus: 'M12 5v14M5 12h14',
		person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c1-4 4-6 8-6s7 2 8 6'
	};
</script>

<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
	<path d={paths[name]} />
</svg>
