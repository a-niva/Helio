<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { append, effectiveSets } from '$lib/db';
	import { createEnv } from '$lib/coach';
	import { deloadWeeks } from '$lib/engagement/rhythm';
	import { MUSCLE_LABEL } from '$lib/coach/zones';
	import { exerciseById } from '$lib/catalog';
	import { isFeasible } from '$lib/catalog/equipment';
	import { MUSCLES } from '$lib/domain';
	import { Button, EmptyState, Icon, Zone } from '$lib/ui';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { coachContext, getTodayStore } from '$lib/today';
	import {
		RUNG_LABEL,
		bestSet,
		coachDecisionsByDay,
		buildHistory,
		equipmentText,
		exerciseSeries,
		findRecords,
		formatDay,
		modeText,
		periodSince,
		recordSessionsOf,
		seriesChartPoints,
		seriesSince,
		sessionDetails,
		summarizeSets
	} from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import type { ChartProPoint } from '$lib/ui/chart';
	import ChartPro from '$lib/ui/chart/ChartPro.svelte';
	import PeriodChips from '$lib/ui/chart/PeriodChips.svelte';
	import { chartPeriod } from '$lib/ui/chart/period.svelte';
	import { formatResult } from '$lib/session/format';
	import SwitchRow from '$lib/settings/SwitchRow.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const NBSP = '\u00a0';
	const store = getTodayStore();
	onMount(() => store.attach());

	const id = $derived(page.url.searchParams.get('id') ?? '');
	const ex = $derived(exerciseById(id));
	const muscles = $derived(
		ex
			? [
					...ex.primary.map((m) => ({ m, main: true })),
					...ex.secondary.map((m) => ({ m, main: false }))
				]
			: []
	);

	const allSets = $derived(effectiveSets(store.events));
	const sets = $derived(allSets.filter((s) => s.exerciseId === id));
	const best = $derived(bestSet(sets, store.equipment));
	const sessionCount = $derived(new Set(sets.map((s) => s.sessionId)).size);
	const recent = $derived(
		buildHistory(store.events, store.equipment)
			.flatMap((s) =>
				s.exercises.filter((e) => e.exerciseId === id).map((e) => ({ at: s.startedAt, e }))
			)
			.slice(0, 5)
	);
	const coach = $derived.by(() => {
		if (!ex) return null;
		const env = createEnv(
			coachContext({
				now: store.events.at(-1)?.at ?? 0,
				events: store.events,
				equipment: store.equipment,
				settings: store.settings
			})
		);
		return { rung: env.j.exSessions(id).at(-1)?.rung ?? null, locked: env.locked(id) };
	});

	// Curve of the best set (estimated strength, best reps or hold), records as diamonds.
	const fullSeries = $derived.by(() => {
		if (!ex || sets.length === 0) return null;
		const ctx = coachContext({
			now: store.events.at(-1)?.at ?? 0,
			events: store.events,
			equipment: store.equipment,
			settings: store.settings
		});
		return exerciseSeries(ctx, id, {
			sets,
			recordSessions: recordSessionsOf(findRecords(allSets, store.equipment), id),
			maxPoints: Infinity
		});
	});
	const deloads = $derived([...deloadWeeks(store.events)]);
	const details = $derived(sessionDetails(sets, store.equipment));
	const series = $derived(
		fullSeries ? seriesSince(fullSeries, periodSince(chartPeriod.value, store.now)) : null
	);
	const points = $derived(
		series
			? seriesChartPoints(series, details, coachDecisionsByDay(store.events, store.equipment, id))
			: []
	);
	const CURVE = { strength: 'Force estimée', reps: 'Meilleure série', hold: 'Meilleur maintien' };
	function openSession(p: ChartProPoint) {
		void goto(resolve(asRoute(`/historique?s=${encodeURIComponent(p.id)}`)));
	}

	// « Faire maintenant »: a free session opened on this exercise, only when none is running.
	const canDoNow = $derived(
		!!ex && isFeasible(store.equipment, ex) && store.view?.state.kind !== 'interrupted'
	);
	function doNow() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		void goto(`${resolve('/seance')}?libre=${encodeURIComponent(id)}`);
	}

	async function setLocked(locked: boolean) {
		await append({ type: 'CoachOverride', payload: { exerciseId: id, locked } });
	}
</script>

<svelte:head><title>Helio — {ex?.name ?? 'exercice'}</title></svelte:head>

<div class="l11" data-testid="exercice">
	<TopBar title={ex?.name ?? 'Exercice'} backHref="/bibliotheque" testid="title" />
	<div class="scroll stack" style:--gap="var(--s-5)">
		{#if !ex}
			<EmptyState
				icon="library"
				title="Exercice introuvable"
				text="Cet exercice n’est pas dans la bibliothèque."
				actionLabel="Voir la bibliothèque"
				href={resolve(asRoute('/bibliotheque'))}
			/>
		{:else}
			<section>
				<ul class="muscles" data-testid="muscles">
					{#each muscles as { m, main } (m)}
						<li class="muscle">
							<i
								class="dot"
								style:background={`var(--m-${MUSCLES.indexOf(m) + 1})`}
								aria-hidden="true"
							></i>
							{MUSCLE_LABEL[m]}{main ? '' : ' (secondaire)'}
						</li>
					{/each}
				</ul>
				<p class="t-small dust mode" data-testid="mode">
					<Icon name={exerciseIcon(ex)} size={20} />
					<span>{modeText(ex)} · {equipmentText(ex)}</span>
				</p>
			</section>

			{#if canDoNow}
				<Button variant="ghost" testid="do-now" onclick={doNow}>
					<Icon name="play" size={20} />Faire maintenant
				</Button>
			{/if}

			{#if sessionCount > 0}
				<section class="facts" data-testid="facts">
					<div>
						<div class="t-label lbl"><Icon name="trophy" size={16} />Meilleure série</div>
						<div class="val best" data-testid="best-set">
							{best ? formatResult(best.result, store.equipment) : '—'}
						</div>
					</div>
					<div>
						<div class="t-label lbl"><Icon name="history" size={16} />Séances</div>
						<div class="val" data-testid="session-count">{sessionCount}</div>
					</div>
					<div>
						<div class="t-label lbl"><Icon name="trend-up" size={16} />Progresse</div>
						<div class="val" data-testid="rung">
							{coach?.rung ? RUNG_LABEL[coach.rung] : '—'}
						</div>
					</div>
				</section>
			{/if}

			{#if fullSeries}
				<Zone
					label={`${CURVE[fullSeries.kind]} (${fullSeries.unit})`}
					icon="trend-up"
					testid="exercise-curve"
				>
					<div class="curve">
						<PeriodChips bind:value={chartPeriod.value} />
						<ChartPro
							{points}
							unit={fullSeries.unit}
							label={series?.answer ?? fullSeries.answer}
							haptics={store.settings.feedback.haptics}
							diamonds="records"
							onopen={openSession}
							fadeKey={chartPeriod.value}
							deloadWeeks={deloads}
							testid="exercise-chart"
							exerciseName={ex.name}
						/>
					</div>
				</Zone>
			{/if}

			<Zone label="Consigne" icon="idea">
				<p class="body" data-testid="cue">{ex.cue}</p>
			</Zone>

			<Zone label="Dernières séances" icon="clock">
				{#if recent.length === 0}
					<p class="body">Tes séances de cet exercice apparaîtront ici.</p>
				{:else}
					{#each recent as r (r.at)}
						<div class="row" data-testid="recent-row">
							<span class="grow">
								<b>{formatDay(r.at)}</b>
								<span class="sub t-data">{summarizeSets(r.e.sets, store.equipment)}</span>
							</span>
							{#if r.e.record}<span class="rec t-label">◆ record</span>{/if}
						</div>
					{/each}
				{/if}
			</Zone>

			{#if sessionCount > 0 || coach?.locked}
				<Zone label="Réglages du coach" icon="coach">
					<SwitchRow
						label="Ne plus ajuster cet exercice"
						sub={`Helio garde tes valeurs${NBSP}: ni hausse ni baisse proposée.`}
						checked={coach?.locked ?? false}
						testid="lock"
						onchange={(v) => void setLocked(v)}
					/>
				</Zone>
			{/if}
		{/if}
	</div>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--gap-section);
		align-content: start;
		padding-top: var(--s-4);
	}
	/* the gap spaces the sections: no Zone margin on top of it */
	.stack > :global(.cz) {
		margin-top: 0;
	}
	.muscles {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-2) var(--s-4);
		list-style: none;
		padding: 0;
		margin: 0 0 var(--s-2);
	}
	.mode {
		display: flex;
		align-items: center;
		gap: var(--s-2);
	}
	.lbl {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin-bottom: var(--s-2);
	}
	/* Narrow fact columns at 360 px: pictogram above the label, not beside it */
	.facts .lbl {
		flex-direction: column;
		align-items: flex-start;
		gap: var(--s-1);
	}
	.muscle {
		font: var(--t-body);
		font-weight: 600;
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: var(--s-1);
	}
	/* The best set ("22 kg × 13") needs the widest column; values never break inside a number */
	.facts {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.8fr) minmax(0, 1fr);
		gap: var(--s-3);
	}
	.val {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	/* "2 × 14 kg · 30 s" breaks at the dot, never inside a number or a unit */
	.val.best {
		white-space: normal;
	}
	.body {
		font: var(--t-body);
	}
	.grow {
		display: grid;
		gap: var(--s-1);
	}
	/* same red as in Historique: beats the colour of .t-label */
	.row .rec {
		color: var(--pr-text);
	}
	.curve {
		display: grid;
		gap: var(--s-3);
	}
</style>
