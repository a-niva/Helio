<script lang="ts">
	/**
	 * S23: the « Ensuite » zone of the rest grid, enlarged for a new exercise (vision v4 §5.3):
	 * its name as a 28 px section title, what to pick up, the target in 28 px digits and the
	 * existing plate diagram when the load changes. Timer, reserve and dock belong to RestScreen.
	 */
	import { STR, fmt } from '$lib/ui/strings.fr';
	import {
		equipmentToTake,
		formatPlanned,
		getSessionController,
		loadingAdvice,
		tempoCue
	} from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';

	const ctrl = getSessionController();

	const cur = $derived(ctrl.current);
	const last = $derived(ctrl.lastSet);
	const equipment = $derived(ctrl.equipment);
	const take = $derived(equipmentToTake(cur?.exercise));
	const cue = $derived(cur ? tempoCue(cur.planned.tempo) : null);
	const advice = $derived(
		cur ? loadingAdvice(equipment, cur.exercise, last?.result.load ?? null, cur.planned.load) : null
	);
</script>

{#if cur}
	<section class="ts" aria-label="Exercice suivant">
		<span class="label">Ensuite · série {cur.setIndex + 1}/{cur.setCount}</span>
		<h2 class="ts-name" data-testid="next-name">{cur.name}</h2>
		<p class="ts-take" data-testid="next-take">{fmt(STR['L-14'].take, { equipment: take })}</p>
		<div class="ts-target">
			<span class="ts-val">{formatPlanned(cur.planned, equipment)}</span>
			{#if cur.exercise?.unilateral}<span class="ts-small">par côté</span>{/if}
			{#if cue}<span class="ts-small">{cue}</span>{/if}
		</div>
		{#if advice && !advice.same}
			<div class="ts-load">
				<LoadingPanel
					{equipment}
					exercise={cur.exercise}
					from={last?.result.load ?? null}
					to={cur.planned.load}
				/>
			</div>
		{/if}
	</section>
{/if}

<style>
	.ts {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
		padding: var(--s-3) 0;
		border-top: var(--b-1) solid var(--line);
		border-bottom: var(--b-1) solid var(--line);
	}
	.ts-name {
		margin-top: var(--s-1);
		font: var(--t-h2);
		text-transform: uppercase;
		overflow-wrap: anywhere;
		view-transition-name: exercise-title;
	}
	.ts-take {
		font: var(--t-small);
		color: var(--dust);
	}
	.ts-target {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--s-1) var(--s-3);
		margin-top: var(--s-2);
	}
	.ts-val {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.ts-small {
		font: var(--t-small);
		color: var(--dust);
	}
	.ts-load {
		margin-top: var(--s-3);
	}
</style>
