<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { append } from '$lib/db';
	import {
		draftToEquipment,
		emptyDraft,
		equipmentToDraft,
		feasibleCount,
		hasSplitStock,
		type EquipmentDraft
	} from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import { Icon } from '$lib/ui';
	import EquipmentEditor from '$lib/settings/EquipmentEditor.svelte';
	import RollingCount from '$lib/settings/RollingCount.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const SAVE_DELAY_MS = 300;

	const store = createEventsStore();
	let draft = $state<EquipmentDraft>(emptyDraft());
	let ready = $state(false);
	let saved = '';
	let timer: ReturnType<typeof setTimeout> | undefined;

	const equipment = $derived(draftToEquipment(draft));
	const count = $derived(feasibleCount(equipment));

	onMount(() => store.attach());

	$effect(() => {
		if (!store.ready || ready) return;
		draft = equipmentToDraft(store.equipment);
		// separate stocks merge into the shared one right away: what is on screen is what counts
		saved = hasSplitStock(store.equipment) ? '' : JSON.stringify(draftToEquipment(draft));
		ready = true;
	});

	async function save() {
		clearTimeout(timer);
		timer = undefined;
		const json = JSON.stringify(equipment);
		if (json === saved) return;
		saved = json;
		await append({ type: 'EquipmentChanged', payload: { equipment: $state.snapshot(equipment) } });
	}

	// Every edit is written (debounced) as one EquipmentChanged event.
	$effect(() => {
		if (!ready) return;
		void JSON.stringify(equipment);
		clearTimeout(timer);
		timer = setTimeout(() => void save(), SAVE_DELAY_MS);
	});

	onDestroy(() => {
		if (timer) void save();
	});
</script>

<svelte:head><title>Helio — mon matériel</title></svelte:head>

<div class="l11" data-testid="materiel">
	<TopBar title="Mon matériel" backHref="/reglages" />
	{#if ready}
		<main class="scroll stack" style="--gap: var(--gap-out)">
			<p class="m-count" data-testid="feasible">
				<Icon name="muscle" size={24} />
				<RollingCount value={count} testid="feasible-count" />
				{count > 1 ? 'exercices faisables' : 'exercice faisable'}
			</p>
			<EquipmentEditor
				bind:draft
				variant="rows"
				showVest
				haptics={store.settings.feedback.haptics}
			/>
			<p class="t-small dust">
				Chaque changement met à jour les propositions de Helio tout de suite.
			</p>
		</main>
	{/if}
</div>

<style>
	.m-count {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-body);
		color: var(--dust);
	}
	.m-count :global(b) {
		font: 800 28px/1 var(--f-num);
		color: var(--bone);
	}
</style>
