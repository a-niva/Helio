<script lang="ts">
	import { Stepper } from '$lib/ui';
	import { pulseStepper } from './feedback';

	let {
		label,
		value,
		min,
		max,
		step,
		unit,
		haptics = true,
		onchange
	}: {
		label: string;
		value: number;
		min: number;
		max: number;
		step: number;
		unit?: string;
		haptics?: boolean;
		onchange: (v: number) => void;
	} = $props();
</script>

<div class="mini">
	<Stepper
		{value}
		{min}
		{max}
		{step}
		{label}
		{unit}
		haptic={() => pulseStepper(haptics)}
		{onchange}
	/>
</div>

<style>
	.mini {
		flex: 1;
		min-width: 0;
	}
	.mini :global(.sq) {
		width: var(--hit-min);
		height: var(--hit-min);
		font-size: 22px;
	}
	.mini :global(.big) {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.mini :global(small) {
		font: var(--t-data);
		margin-left: var(--s-1);
	}
</style>
