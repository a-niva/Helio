<script lang="ts">
	import { goto } from '$app/navigation';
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
		onchange: (load: Load) => void;
		haptic?: () => void;
		onwhy?: () => void;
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
	const maxHint = $derived(
		values.length > 0
			? fmt(STR['L-19'].text, { load: formatNumber(values[values.length - 1]) })
			: undefined
	);

	function setKg(v: number) {
		const next = loads[Math.min(loads.length - 1, Math.max(0, idx + (v > values[idx] ? 1 : -1)))];
		if (next) onchange(next);
	}

	function toEquipment() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- route owned by L11
		void goto('/materiel');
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
			source={coach ? 'coach' : 'user'}
			decLabel="Moins de charge"
			incLabel="Plus de charge"
			{maxHint}
			hintLink={{ label: STR['L-19'].link, onclick: toEquipment }}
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
