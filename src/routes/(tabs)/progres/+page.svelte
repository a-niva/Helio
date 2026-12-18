<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { Icon, Skeleton } from '$lib/ui';
	import { getTodayStore } from '$lib/today';
	import { MUSCLE_SHORT, seriesFigure } from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import { formatNumber } from '$lib/ui/format';
	import { chartExercise, chartPeriod } from '$lib/ui/chart/period.svelte';
	import PeriodChips from '$lib/ui/chart/PeriodChips.svelte';
	import MiniLine from '$lib/ui/chart/MiniLine.svelte';
	import MiniBalance from '$lib/ui/chart/MiniBalance.svelte';
	import WeekColumns from '$lib/ui/chart/WeekColumns.svelte';
	import SegmentBar from '$lib/ui/chart/SegmentBar.svelte';
	import AnswerCard from './AnswerCard.svelte';

	const NBSP = '\u00a0';
	import { progressData, TRUST_PARTS } from './data.svelte';

	const store = getTodayStore();
	onMount(() => store.attach());

	const data = progressData(
		store,
		() => chartPeriod.value,
		() => chartExercise.value
	);
	const series = $derived(data.series);
	const bal = $derived(data.bal);
	const trust = $derived(data.trust);
	const balanceRows = $derived(
		bal.rows.map((r) => ({
			key: r.muscle,
			label: MUSCLE_SHORT[r.muscle],
			value: r.avg,
			target: r.target,
			below: r.below
		}))
	);
	const goal = $derived(data.goal);
	const objective = $derived(
		`Objectif${NBSP}: ${goal}${NBSP}${goal > 1 ? 'séances' : 'séance'} par semaine`
	);
	const LINKS = [
		{ href: '/historique', label: 'Historique', id: 'historique' },
		{ href: '/bibliotheque', label: 'Bibliothèque', id: 'bibliotheque' }
	];
	const detail = (q: string) => `/progres/detail?q=${q}`;
</script>

<svelte:head><title>Helio — progrès</title></svelte:head>

<main class="pg" data-testid="progres">
	<h1 class="pg-title">Progrès</h1>

	{#if !data.enough}
		<div class="pg-empty" data-testid="progres-empty">
			<Skeleton label="Aucun progrès à afficher pour le moment" />
			<p class="pg-body">Tes progrès apparaîtront ici après quelques séances.</p>
		</div>
	{:else}
		<PeriodChips bind:value={chartPeriod.value} />
		<div class="pg-cards">
			<AnswerCard
				id="progress"
				href={detail('progression')}
				question="Je progresse&nbsp;?"
				figure={series ? seriesFigure(series.points, series.unit) : '—'}
				answer={series?.answer ?? 'Choisis un exercice.'}
			>
				{#snippet chart()}
					{#if series && series.points.length > 0}
						<MiniLine values={series.points.map((p) => p.y)} label={series.answer} />
					{/if}
				{/snippet}
			</AnswerCard>
			<AnswerCard
				id="balance"
				href={detail('equilibre')}
				question="Équilibré&nbsp;?"
				figure={bal.enough ? `${bal.inTarget}/${bal.rows.length}` : '—'}
				unit={bal.enough ? 'dans la cible' : ''}
				answer={bal.headline}
			>
				{#snippet chart()}
					{#if bal.enough}
						<MiniBalance
							rows={balanceRows}
							label="Séries par semaine et par muscle, avec la cible"
						/>
					{/if}
				{/snippet}
			</AnswerCard>
			<AnswerCard
				id="regular"
				href={detail('regularite')}
				question="Régulier&nbsp;?"
				figure={data.weeksCount ? `${data.weeksMet}/${data.weeksCount}` : '—'}
				unit={data.weeksCount ? 'sem.' : ''}
				answer={objective}
			>
				{#snippet chart()}
					{#if data.weekColumns.length}
						<WeekColumns
							columns={data.weekColumns}
							goal={data.goal}
							label={data.reg.answer}
							testid="weeks-grid"
						/>
					{/if}
				{/snippet}
			</AnswerCard>
			<AnswerCard
				id="coach"
				href={detail('coach')}
				question="Coach juste&nbsp;?"
				figure={trust.keptPct !== null ? `${formatNumber(trust.keptPct)}${NBSP}%` : '—'}
				unit={trust.keptPct !== null ? 'gardées' : ''}
				answer={trust.answer}
			>
				{#snippet chart()}
					<SegmentBar parts={TRUST_PARTS(trust)} testid="coach-bars" />
				{/snippet}
			</AnswerCard>
		</div>
	{/if}

	<nav class="pg-more" aria-label="Plus">
		{#each LINKS as l (l.id)}
			<a class="pg-link" href={resolve(asRoute(l.href))} data-testid={`link-${l.id}`}>
				{l.label}
				<Icon name="forward" />
			</a>
		{/each}
	</nav>
</main>

<style>
	.pg {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
		padding: var(--s-4) var(--pad);
	}
	.pg-title {
		font: var(--t-h1);
		text-transform: uppercase;
	}
	.pg-body {
		font: var(--t-body);
		color: var(--dust);
	}
	.pg-empty {
		display: grid;
		gap: var(--s-5);
	}
	.pg-cards {
		border-top: 1px solid var(--line);
	}
	.pg-more {
		display: grid;
	}
	.pg-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
		font: var(--t-body);
		font-weight: 600;
		text-decoration: none;
	}
	.pg-link:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
