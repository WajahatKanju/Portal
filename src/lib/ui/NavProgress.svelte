<script lang="ts">
	import { navigating } from '$app/state';
</script>

{#if navigating.to}
	<div class="np" role="progressbar" aria-label="Loading page"></div>
{/if}

<style>
	.np {
		position: fixed;
		inset: 0 0 auto 0;
		z-index: 50;
		height: 3px;
		background: linear-gradient(90deg, transparent, var(--primary), transparent);
		background-size: 40% 100%;
		background-repeat: no-repeat;
		animation: np-run 1s ease-in-out infinite;
	}
	@keyframes np-run {
		from {
			background-position: -40% 0;
		}
		to {
			background-position: 140% 0;
		}
	}
</style>
