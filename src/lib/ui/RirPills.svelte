<script lang="ts">
	import Chip from './Chip.svelte';
	import ReserveGauge from './ReserveGauge.svelte';
	import { STR } from './strings.fr';

	let {
		value = $bindable(null),
		suggested = null,
		label = 'Réserve',
		onchange
	}: {
		value?: number | null;
		suggested?: number | null;
		label?: string;
		onchange?: (value: number | null) => void;
	} = $props();

	const options = [
		{ v: 0, text: '0' },
		{ v: 1, text: '1' },
		{ v: 2, text: '2' },
		{ v: 3, text: '3' },
		{ v: 4, text: '4+' }
	];

	const hint = $derived(value === null ? '' : STR['L-11'][Math.min(4, value) as 0 | 1 | 2 | 3 | 4]);

	function pick(v: number) {
		value = value === v ? null : v;
		onchange?.(value);
	}
</script>

<div class="rp">
	<div class="chips" role="radiogroup" aria-label={label} data-testid="rir-chips">
		{#each options as o (o.v)}
			<Chip
				selected={value === o.v}
				proposed={value === null && suggested === o.v}
				label={`${label} ${o.text}`}
				onclick={() => pick(o.v)}
			>
				<span class="cell level-{Math.min(o.v, 4)}">
					<ReserveGauge level={o.v} />
					{o.text}
				</span>
			</Chip>
		{/each}
	</div>
	<!-- one fixed line: the chosen option in words, so the row never grows -->
	<p class="hint" data-testid="rir-hint" aria-live="polite">{hint}</p>
</div>

<style>
	.chips {
		display: flex;
		gap: var(--s-2);
	}
	.cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-1);
		line-height: 1;
	}
	/* Colour only at the extremes, only on the gauge; the selected chip keeps its fill's contrast */
	.cell.level-0 :global(.rg) {
		color: var(--pr);
	}
	.cell.level-1 :global(.rg) {
		color: var(--caution);
	}
	:global(.chip.selected) .cell.level-1 :global(.rg) {
		color: inherit;
	}
	:global(.chip:not(.selected)) .cell:not(.level-0):not(.level-1) :global(.rg) {
		color: var(--dust);
	}
	.hint {
		height: var(--s-5);
		margin-top: var(--s-2);
		font: var(--t-small);
		color: var(--dust);
	}
</style>
