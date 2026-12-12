<script lang="ts">
	import { page } from '$app/state';
	import { appPath } from '../lib/paths';
</script>

<svelte:head><title>Something’s not here · Portal</title></svelte:head>

<section class="card">
	<h2>{page.status === 404 ? 'We couldn’t find that page' : 'Something went wrong'}</h2>
	<p class="muted">{page.status === 404 ? 'It may have moved.' : 'Please try again in a moment.'}</p>
	<div class="row"><a class="btn primary" href={appPath('/')}>Take me home</a></div>
</section>
