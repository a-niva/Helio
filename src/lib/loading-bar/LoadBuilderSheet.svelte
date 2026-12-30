<!--
  « Monter la barre » behind a load field: barbell, or a plate-loaded dumbbell. Renders nothing
  when the load cannot be built plate by plate.
-->
<script lang="ts">
	import type { Equipment, Exercise, Load } from '$lib/domain';
	import { Button, Sheet } from '$lib/ui';
	import BarLoader from './BarLoader.svelte';
	import { loadingContext, withBarKg } from './loading';

	let {
		load,
		exercise,
		equipment,
		open = $bindable(false),
		onload,
		onequipment
	}: {
		load: Load;
		/** Decides which bar is loaded (straight or curl). */
		exercise?: Exercise;
		equipment: Equipment;
		/** The sheet is showing. */
		open?: boolean;
		onload: (load: Load) => void;
		onequipment: (equipment: Equipment) => void;
	} = $props();

	const mode = $derived(
		load.kind === 'barbell' ? 'barbell' : load.kind === 'implement' ? 'dumbbell' : null
	);
	const pair = $derived(load.kind === 'implement' && load.count === 2);
	const usable = $derived(!!mode && !!loadingContext(equipment, mode, pair, exercise));
	const label = $derived(mode === 'barbell' ? 'Monter la barre' : 'Monter l’haltère');

	// The load field may sit in a scrolling list inside another sheet, which would clip this one.
	function toBody(node: HTMLElement) {
		document.body.append(node);
		return { destroy: () => node.remove() };
	}

	function change(totalKg: number) {
		if (load.kind === 'barbell') onload({ kind: 'barbell', totalKg });
		else if (load.kind === 'implement') onload({ ...load, kg: totalKg });
	}
</script>

{#if mode && usable}
	<div class="lbs-open">
		<Button variant="ghost" testid="bar-open" onclick={() => (open = true)}>
			{label}
		</Button>
	</div>

	<div use:toBody>
		<Sheet bind:open {label} title={label} detent="full">
			<BarLoader
				{equipment}
				{mode}
				{exercise}
				{pair}
				totalKg={load.kind === 'barbell' ? load.totalKg : load.kind === 'implement' ? load.kg : 0}
				onchange={change}
				onbarchange={(barKg) => onequipment(withBarKg(equipment, barKg, exercise))}
			/>
			<div class="lbs-done">
				<Button size="xl" testid="bar-done" onclick={() => (open = false)}>C’est monté</Button>
			</div>
		</Sheet>
	</div>
{/if}

<style>
	.lbs-open {
		display: grid;
		margin-top: var(--s-2);
	}
	/* used in session: 56 px */
	.lbs-open :global(.btn) {
		height: var(--hit-session);
		min-height: var(--hit-session);
	}
	.lbs-done {
		position: sticky;
		bottom: 0;
		display: grid;
		padding-top: var(--s-3);
		background: var(--slab);
	}
</style>
