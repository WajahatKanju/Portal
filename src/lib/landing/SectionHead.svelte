<script lang="ts">
	import StatusPill from '../ui/StatusPill.svelte';
	import { reveal } from '../ui/reveal';
	import { jelly } from '../ui/jelly';
	import { stText, stTone, type St } from './data';

	let { id, title, lead, status }: { id: string; title: string; lead: string; status?: St } = $props();
</script>

<div class="head" use:reveal>
	{#if status}<StatusPill tone={stTone[status]}>{stText[status]}</StatusPill>{/if}
	<h2 {id} use:jelly>{title}</h2>
	<p>{lead}</p>
</div>
