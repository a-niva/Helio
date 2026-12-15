<script lang="ts">
	import { Skeleton } from '$lib/ui';
</script>

<!-- Placeholder until L12 (Progrès) replaces this page. -->
<svelte:head><title>Helio — progrès</title></svelte:head>

<main class="wrap" data-testid="progres-placeholder">
	<h1 class="title">Progrès</h1>
	<Skeleton />
	<p class="dust">Tes progrès apparaîtront ici après quelques séances.</p>
</main>

<style>
	.wrap {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--s-5);
		padding: var(--s-4) var(--pad);
	}
	.title {
		font: var(--t-h1);
		font-size: 40px;
		text-transform: uppercase;
	}
	.dust {
		color: var(--dust);
		font: var(--t-body);
	}
</style>
