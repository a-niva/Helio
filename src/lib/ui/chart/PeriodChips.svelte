<script lang="ts">
	import Chip from '$lib/ui/Chip.svelte';
	import { PERIODS, type Period } from '$lib/progress/period';

	let { value = $bindable() }: { value: Period } = $props();
</script>

<div class="pc" role="radiogroup" aria-label="Période" data-testid="period-chips">
	{#each PERIODS as p (p.id)}
		<span class="pc-item">
			<Chip text selected={value === p.id} testid={`period-${p.id}`} onclick={() => (value = p.id)}>
				{p.label}
			</Chip>
		</span>
	{/each}
</div>

<style>
	.pc {
		display: flex;
		gap: var(--s-2);
	}
	.pc-item {
		display: flex;
	}
	.pc-item :global(.chip) {
		height: var(--hit-min);
		white-space: nowrap;
	}
</style>
