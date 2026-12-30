<script lang="ts">
	import { achievableLoads, loadValueKg } from '$lib/catalog';
	import type { Equipment, Exercise, Load } from '$lib/domain';
	import { Stepper } from '$lib/ui';
	import { formatNumber } from '$lib/ui/format';
	import { STR, fmt } from '$lib/ui/strings.fr';

	let {
		exercise,
		equipment,
		load,
		disabled = false,
		coach = false,
		fluid = false,
		onchange,
		haptic,
		onwhy
	}: {
		exercise: Exercise | undefined;
		equipment: Equipment;
		load: Load;
		disabled?: boolean;
		/** The load comes from the coach and was not touched yet. */
		coach?: boolean;
		fluid?: boolean;
		onchange: (load: Load) => void;
		haptic?: () => void;
		onwhy?: () => void;
	} = $props();

	/** A load done with other equipment stays in the list: it is shown as it is, not rounded. */
	const loads = $derived.by(() => {
		const all = exercise ? achievableLoads(equipment, exercise) : [];
		if (all.length === 0 || all[0].kind === 'band' || load.kind === 'none') return all;
		const kg = loadValueKg(equipment, load);
		if (all.some((l) => Math.abs(loadValueKg(equipment, l) - kg) < 1e-6)) return all;
		return [...all, load].sort((a, b) => loadValueKg(equipment, a) - loadValueKg(equipment, b));
	});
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
	const maxHint = $derived(
		values.length > 0
			? `${fmt(STR['L-19'].text, { load: formatNumber(values[values.length - 1]) })} Modifiable dans Réglages › Mon matériel.`
			: undefined
	);

	function setKg(v: number) {
		const next = loads[Math.min(loads.length - 1, Math.max(0, idx + (v > values[idx] ? 1 : -1)))];
		if (next) onchange(next);
	}
</script>

{#if loads.length > 1 && load.kind !== 'band'}
	<div class:locked={disabled}>
		<Stepper
			label="Charge"
			unit="kg"
			bind:value={() => values[idx], setKg}
			{step}
			min={values[0]}
			max={values[values.length - 1]}
			{fluid}
			source={coach ? 'coach' : 'user'}
			decLabel="Moins de charge"
			incLabel="Plus de charge"
			{maxHint}
			{haptic}
			{onwhy}
		/>
	</div>
{/if}

<style>
	.locked {
		pointer-events: none;
		opacity: 0.5;
	}
</style>
