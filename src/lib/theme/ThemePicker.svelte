<script lang="ts">
	import { onMount } from 'svelte';
	import { defaultTheme, themeById, themes } from './theme';
	import { loadTheme, saveTheme, showTheme } from './preference';

	let selected = $state(defaultTheme.id);

	function choose() {
		const theme = themeById(selected);
		showTheme(theme);
		saveTheme(theme);
	}

	onMount(() => {
		const theme = loadTheme();
		selected = theme.id;
		showTheme(theme);
	});
</script>

<select class="picker" aria-label="Theme" bind:value={selected} onchange={choose}>
	{#each themes as theme (theme.id)}
		<option value={theme.id}>{theme.label}</option>
	{/each}
</select>

<style>
	.picker {
		min-height: 34px;
		padding: 0 10px;
		border: 1px solid var(--border);
		border-radius: var(--r-control);
		font: inherit;
		font-size: 0.85rem;
		font-weight: 700;
		cursor: pointer;
	}
</style>
