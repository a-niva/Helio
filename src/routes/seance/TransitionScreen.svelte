<script lang="ts">
	import { setLabel } from '$lib/session/format';
	/**
	 * S23: the « Ensuite » zone of the rest grid, enlarged for a new exercise (vision v4 §5.3):
	 * its name as a 28 px section title, what to pick up, the target in 28 px digits and the
	 * existing plate diagram when the load changes. Timer, reserve and dock belong to RestScreen.
	 */
	import type { Snippet } from 'svelte';
	import { FitTitle } from '$lib/ui';
	import { VT_NAMES } from '$lib/ui/motion';
	import { STR, fmt } from '$lib/ui/strings.fr';
	import {
		equipmentToTake,
		formatPlanned,
		getSessionController,
		loadingAdvice,
		tempoCue
	} from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';

	/** The « Régler » button, on the target row. */
	let { setup }: { setup?: Snippet } = $props();

	const ctrl = getSessionController();

	const cur = $derived(ctrl.current);
	const last = $derived(ctrl.lastSet);
	const equipment = $derived(ctrl.equipment);
	const take = $derived(equipmentToTake(cur?.exercise));
	const cue = $derived(cur ? tempoCue(cur.planned.tempo) : null);
	// « Prends : … » rides on the title row when both fit on one line; else it joins the diagram
	// caption (or gets its own line without a diagram). A hidden one-line probe measures it.
	let headW = $state(0);
	let probeW = $state(0);
	const takeText = $derived(fmt(STR['L-14'].take, { equipment: take }));
	const takeInline = $derived(headW > 0 && probeW > 0 && probeW <= headW);
	const advice = $derived(
		cur ? loadingAdvice(equipment, cur.exercise, last?.result.load ?? null, ctrl.draft.load) : null
	);
</script>

{#if cur}
	<section class="ts" aria-label="Exercice suivant">
		<span class="label">Ensuite · série {setLabel(cur)}</span>
		<div class="ts-head" bind:clientWidth={headW}>
			<div class="ts-name" style:view-transition-name={VT_NAMES.exerciseTitle}>
				<FitTitle text={cur.name} level={2} max={32} min={28} testid="next-name" />
			</div>
			{#if takeInline}<p class="ts-take m-fade" data-testid="next-take">{takeText}</p>{/if}
			<span class="ts-probe-box" aria-hidden="true">
				<span class="ts-probe" bind:clientWidth={probeW}>
					<span class="ts-probe-name">{cur.name}</span><span class="ts-probe-take">{takeText}</span>
				</span>
			</span>
		</div>
		{#if !takeInline && !(advice && !advice.same)}
			<p class="ts-take m-fade" data-testid="next-take">{takeText}</p>
		{/if}
		<div class="ts-target m-fade">
			<span class="ts-val">{formatPlanned(ctrl.upcoming ?? cur.planned, equipment)}</span>
			{#if cur.exercise?.unilateral}<span class="ts-small">par côté</span>{/if}
			{#if cue}<span class="ts-small">{cue}</span>{/if}
			{@render setup?.()}
		</div>
		{#if advice && !advice.same}
			<div class="ts-load m-fade">
				<LoadingPanel
					{equipment}
					exercise={cur.exercise}
					from={last?.result.load ?? null}
					to={ctrl.draft.load}
					compact
				>
					{#if !takeInline}
						· <span data-testid="next-take">{takeText}</span>
					{/if}
				</LoadingPanel>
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
	.ts-head {
		position: relative;
		display: flex;
		align-items: baseline;
		gap: var(--s-3);
		margin-top: var(--s-1);
	}
	.ts-probe-box {
		position: absolute;
		inset: 0;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
	}
	.ts-probe {
		position: absolute;
		left: 0;
		top: 0;
		display: inline-flex;
		align-items: baseline;
		gap: var(--s-3);
		white-space: nowrap;
	}
	.ts-probe-name {
		font: 800 32px/1 var(--f-num);
		text-transform: uppercase;
	}
	.ts-probe-take {
		font: var(--t-small);
	}
	.ts-name {
		min-width: 0;
	}
	.ts-take {
		flex: none;
		font: var(--t-small);
		color: var(--dust);
	}
	.ts-target {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--s-1) var(--s-3);
		margin-top: var(--s-1);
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
		margin-top: var(--s-2);
	}
</style>
