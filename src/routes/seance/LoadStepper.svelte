<script lang="ts">
	import { achievableLoads, loadValueKg } from '$lib/catalog';
	import type { Equipment, Exercise, Load } from '$lib/domain';
	import { Stepper } from '$lib/ui';

	let {
		exercise,
		equipment,
		load,
		disabled = false,
		onchange
	}: {
		exercise: Exercise | undefined;
		equipment: Equipment;
		load: Load;
		disabled?: boolean;
		onchange: (load: Load) => void;
	} = $props();

	const loads = $derived(exercise ? achievableLoads(equipment, exercise) : []);
	const values = $derived(loads.map((l) => loadValueKg(equipment, l)));
	const idx = $derived.by(() => {
		const kg = loadValueKg(equipment, load);
		let best = 0;
		values.forEach((v, i) => {
			if (Math.abs(v - kg) < Math.abs(values[best] - kg)) best = i;
		});
		return best;
	});
	const step = $derived.by(() => {
		let min = Infinity;
		for (let i = 1; i < values.length; i++) min = Math.min(min, values[i] - values[i - 1]);
		return Number.isFinite(min) && min > 0 ? min : 1;
	});

	function setKg(v: number) {
		const next = loads[Math.min(loads.length - 1, Math.max(0, idx + (v > values[idx] ? 1 : -1)))];
		if (next) onchange(next);
	}
</script>

{#if loads.length > 1 && load.kind !== 'band'}
	<div class:locked={disabled}>
		<Stepper
			label="Charge"
			bind:value={() => values[idx], setKg}
			{step}
			min={values[0]}
			max={values[values.length - 1]}
			decLabel="Moins de charge"
			incLabel="Plus de charge"
		/>
	</div>
{/if}

<style>
	.locked {
		pointer-events: none;
		opacity: 0.5;
	}
</style>
