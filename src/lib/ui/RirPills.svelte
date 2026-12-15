<script lang="ts">
	import Chip from './Chip.svelte';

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

	function pick(v: number) {
		value = value === v ? null : v;
		onchange?.(value);
	}
</script>

<div class="chips" role="radiogroup" aria-label={label} data-testid="rir-chips">
	{#each options as o (o.v)}
		<Chip
			selected={value === o.v}
			proposed={value !== o.v && suggested === o.v}
			label={`${label} ${o.text}`}
			onclick={() => pick(o.v)}
		>
			{o.text}
		</Chip>
	{/each}
</div>

<style>
	.chips {
		display: flex;
		gap: var(--s-2);
	}
</style>
