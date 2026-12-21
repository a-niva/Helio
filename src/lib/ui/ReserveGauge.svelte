<!--
  ReserveGauge: a battery for « how many reps did you have left ». level 0 = empty, 1-3 = that many
  segments, 4 (or more) = full. Drawn in currentColor; the caller colours the extremes.
-->
<script lang="ts">
	let { level, width = 28 }: { level: number; width?: number } = $props();

	const filled = $derived(Math.max(0, Math.min(4, Math.round(level))));
</script>

<svg
	class="rg"
	viewBox="0 0 28 14"
	{width}
	height={width / 2}
	aria-hidden="true"
	data-testid="reserve-gauge"
	data-level={filled}
>
	<rect
		x="1"
		y="1"
		width="23"
		height="12"
		rx="3"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
	/>
	<rect x="25.5" y="4.5" width="2" height="5" rx="1" fill="currentColor" />
	{#each [0, 1, 2, 3] as i (i)}
		{#if i < filled}
			<rect x={4 + i * 4.75} y="4" width="3.75" height="6" rx="0.75" fill="currentColor" />
		{/if}
	{/each}
</svg>

<style>
	.rg {
		display: block;
		flex: none;
	}
</style>
