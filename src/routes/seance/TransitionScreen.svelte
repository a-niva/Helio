<script lang="ts">
	import { Button, CoachValue, RirPills } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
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
	const remaining = $derived(ctrl.restRemainingS);
	const time = $derived(
		remaining < 0 ? `+${formatDuration(-remaining)}` : formatDuration(remaining)
	);
	const take = $derived(equipmentToTake(cur?.exercise));
	const cue = $derived(cur ? tempoCue(cur.planned.tempo) : null);
	const advice = $derived(
		cur ? loadingAdvice(equipment, cur.exercise, last?.result.load ?? null, cur.planned.load) : null
	);
	const lastPlanned = $derived(
		ctrl.session?.blocks.find((b) => b.block.blockId === last?.blockId)?.block.sets[
			last?.setIndex ?? 0
		]
	);
	const showRir = $derived(
		ctrl.settings.coach.askRir === 'always' ||
			(ctrl.settings.coach.askRir === 'loaded_only' &&
				lastPlanned?.mode === 'load_reps' &&
				lastPlanned.load.kind !== 'none')
	);
</script>

{#if cur}
	<div class="scroll" data-testid="transition-screen">
		<div class="top">
			<span class="label">Repos · exercice suivant</span>
			<span class="clock" role="timer" data-testid="rest-timer" class:over={remaining < 0}>
				{time}
			</span>
		</div>

		<div class="label sect">Ensuite</div>
		<h1 class="title name" data-testid="next-name">{cur.name}</h1>

		<div class="row" data-testid="next-take">
			<span class="label">Prends</span>
			<span class="body">{fmt(STR['L-14'].take, { equipment: take })}</span>
		</div>
		<div class="row">
			<span class="label">Cible</span>
			<CoachValue>
				<span class="target">{formatPlanned(cur.planned, equipment)}</span>
			</CoachValue>
			{#if cue}<span class="data dust">{cue}</span>{/if}
		</div>

		{#if advice && !advice.same}
			<div class="label sect">Haltère</div>
			<LoadingPanel
				{equipment}
				exercise={cur.exercise}
				from={last?.result.load ?? null}
				to={cur.planned.load}
			/>
		{/if}

		{#if showRir}
			<div class="label sect">{STR['L-11']}</div>
			<div class="rir">
				<RirPills
					value={last?.result.rir ?? null}
					suggested={lastPlanned?.rirTarget ?? null}
					onchange={(v) => void ctrl.setLastRir(v)}
				/>
			</div>
		{/if}
	</div>

	<div class="dock row">
		<Button variant="ghost" testid="rest-plus" onclick={() => void ctrl.extendRest(30)}>
			+30&nbsp;s
		</Button>
		<div class="skip">
			<Button variant="solid" testid="rest-skip" onclick={() => void ctrl.skipRest()}>
				Passer
			</Button>
		</div>
	</div>
{/if}

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-top: var(--s-3);
	}
	.clock {
		font: var(--t-h1);
		font-variant-numeric: tabular-nums;
		view-transition-name: timer;
	}
	.clock.over {
		color: var(--dust);
	}
	.sect {
		margin-top: var(--s-5);
	}
	.name {
		margin-top: var(--s-2);
		view-transition-name: exercise-title;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--s-2) var(--s-3);
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
		padding: var(--s-2) 0;
	}
	.body {
		font: var(--t-body);
	}
	.target {
		font: var(--t-h2);
	}
	.rir {
		margin-top: var(--s-2);
	}
	.dock.row {
		flex-direction: row;
	}
	.dock.row > :global(.btn) {
		flex: 1;
	}
	.skip {
		flex: 1.6;
	}
</style>
