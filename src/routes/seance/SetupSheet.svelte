<script lang="ts">
	/** Sets up the next set during the rest: load, bar, reps. The rest keeps running, and says so. */
	import { achievableLoads } from '$lib/catalog';
	import LoadBuilderSheet from '$lib/loading-bar/LoadBuilderSheet.svelte';
	import { getSessionController, loadingAdvice } from '$lib/session';
	import { setLabel } from '$lib/session/format';
	import { Button, Sheet, Stepper } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
	import { STR, fmt } from '$lib/ui/strings.fr';
	import LoadingPanel from './LoadingPanel.svelte';
	import LoadStepper from './LoadStepper.svelte';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const ctrl = getSessionController();
	const cur = $derived(ctrl.current);
	const draft = $derived(ctrl.draft);
	const equipment = $derived(ctrl.equipment);
	const iso = $derived(cur?.planned.mode === 'isometric');
	const from = $derived(ctrl.lastSet?.result.load ?? null);
	const hasLoad = $derived(
		!!cur?.exercise &&
			draft.load.kind !== 'band' &&
			achievableLoads(equipment, cur.exercise).length > 1
	);
	const changed = $derived(!!cur && !loadingAdvice(equipment, cur.exercise, from, draft.load).same);
	const clock = $derived(
		ctrl.restRemainingS >= 0
			? formatDuration(ctrl.restRemainingS)
			: `+${formatDuration(-ctrl.restRemainingS)}`
	);
</script>

{#if cur}
	<Sheet bind:open label="Régler la prochaine série" title="Régler">
		<div class="su" data-testid="setup-sheet">
			<p class="su-sub">
				{cur.name} · série {setLabel(cur)}
			</p>
			<p class="su-rest" role="timer" data-testid="setup-rest">
				{fmt(STR.REST.running, { time: clock })}
			</p>
			{#if hasLoad}
				<LoadStepper
					exercise={cur.exercise}
					{equipment}
					load={draft.load}
					onchange={(load) => ctrl.setDraft({ load })}
					haptic={() => ctrl.pulse('stepper')}
				/>
				<LoadBuilderSheet
					load={draft.load}
					exercise={cur.exercise}
					{equipment}
					onload={(load) => ctrl.setDraft({ load })}
					onequipment={(e) => void ctrl.saveEquipment(e)}
				/>
				{#if changed}
					<LoadingPanel {equipment} exercise={cur.exercise} {from} to={draft.load} />
				{/if}
			{/if}
			{#if iso}
				<Stepper
					label="Durée visée"
					unit="s"
					bind:value={() => draft.holdS ?? 0, (v) => ctrl.setDraft({ holdS: v })}
					step={5}
					min={5}
					max={600}
				/>
			{:else}
				<Stepper
					label="Répétitions"
					unit="reps"
					bind:value={() => draft.reps ?? 0, (v) => ctrl.setDraft({ reps: v })}
					min={0}
					max={99}
					decLabel="Moins une répétition"
					incLabel="Plus une répétition"
					haptic={() => ctrl.pulse('stepper')}
				/>
			{/if}
			<Button size="xl" testid="setup-done" onclick={() => (open = false)}>C’est réglé</Button>
		</div>
	</Sheet>
{/if}

<style>
	.su {
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
	}
	.su-sub,
	.su-rest {
		font: var(--t-small);
		color: var(--dust);
	}
	.su-rest {
		margin-top: calc(-1 * var(--s-3));
		color: var(--bone);
		font-variant-numeric: tabular-nums;
	}
</style>
