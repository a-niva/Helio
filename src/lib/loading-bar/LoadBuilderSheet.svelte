<!--
  « Monter la barre » behind a load field: barbell, or a plate-loaded dumbbell. Renders nothing
  when the load cannot be built plate by plate.
-->
<script lang="ts">
	import type { Equipment, Load } from '$lib/domain';
	import { Button, Sheet } from '$lib/ui';
	import BarLoader from './BarLoader.svelte';
	import { loadingContext, withBarKg } from './loading';

	let {
		load,
		equipment,
		onload,
		onequipment
	}: {
		load: Load;
		equipment: Equipment;
		onload: (load: Load) => void;
		onequipment: (equipment: Equipment) => void;
	} = $props();

	let open = $state(false);

	const mode = $derived(
		load.kind === 'barbell' ? 'barbell' : load.kind === 'implement' ? 'dumbbell' : null
	);
	const pair = $derived(load.kind === 'implement' && load.count === 2);
	const usable = $derived(!!mode && !!loadingContext(equipment, mode, pair));
	const label = $derived(mode === 'barbell' ? 'Monter la barre' : 'Monter l’haltère');

	function change(totalKg: number) {
		if (load.kind === 'barbell') onload({ kind: 'barbell', totalKg });
		else if (load.kind === 'implement') onload({ ...load, kg: totalKg });
	}
</script>

{#if mode && usable}
	<Button variant="ghost" testid="bar-open" onclick={() => (open = true)}>{label}</Button>

	<Sheet bind:open {label} title={label} detent="full">
		<BarLoader
			{equipment}
			{mode}
			{pair}
			totalKg={load.kind === 'barbell' ? load.totalKg : load.kind === 'implement' ? load.kg : 0}
			onchange={change}
			onbarchange={(barKg) => onequipment(withBarKg(equipment, barKg))}
		/>
		<Button size="xl" testid="bar-done" onclick={() => (open = false)}>C’est monté</Button>
	</Sheet>
{/if}
