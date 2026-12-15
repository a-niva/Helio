<script lang="ts">
	let {
		variant = 'chart',
		rows = 3,
		label = 'Rien à afficher pour le moment'
	}: { variant?: 'chart' | 'list'; rows?: number; label?: string } = $props();
</script>

<div class="skeleton {variant}" role="img" aria-label={label} data-testid="skeleton">
	{#if variant === 'list'}
		{#each Array.from({ length: rows }, (_, n) => n) as i (i)}
			<div class="row"><span class="dot"></span><span class="line"></span></div>
		{/each}
	{:else}
		<svg viewBox="0 0 350 120" preserveAspectRatio="none" aria-hidden="true">
			<path d="M0 100H350M0 60H350M0 20H350" />
			<path class="trend" d="M10 90L90 70L170 78L250 44L340 30" />
		</svg>
	{/if}
</div>

<style>
	.skeleton {
		color: var(--line);
	}
	.chart svg {
		display: block;
		width: 100%;
		height: 120px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-dasharray: 2 6;
	}
	.trend {
		stroke-dasharray: 8 8;
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-height: var(--hit-session);
		border-bottom: 2px dashed currentColor;
	}
	.dot {
		width: var(--s-5);
		height: var(--s-5);
		border: 2px dashed currentColor;
		border-radius: var(--r-1);
	}
	.line {
		flex: 1;
		height: 0;
		border-top: 2px dashed currentColor;
	}
</style>
