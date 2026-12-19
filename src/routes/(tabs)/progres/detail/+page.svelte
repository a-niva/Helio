<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Chip, Icon, Skeleton, scrollFade } from '$lib/ui';
	import { getTodayStore } from '$lib/today';
	import {
		formatDay,
		muscleExercises,
		muscleWeeks,
		PERIOD_PHRASE,
		sparkPoints,
		type BalanceRow
	} from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import { goBack } from '$lib/nav/back';
	import { formatNumber } from '$lib/ui/format';
	import type { ChartProPoint } from '$lib/ui/chart';
	import { chartExercise, chartPeriod } from '$lib/ui/chart/period.svelte';
	import ChartPro from '$lib/ui/chart/ChartPro.svelte';
	import PeriodChips from '$lib/ui/chart/PeriodChips.svelte';
	import ChartTable from '$lib/ui/chart/ChartTable.svelte';
	import MiniLine from '$lib/ui/chart/MiniLine.svelte';
	import MuscleWeeks from '$lib/ui/chart/MuscleWeeks.svelte';
	import SegmentBar from '$lib/ui/chart/SegmentBar.svelte';
	import WeekColumns from '$lib/ui/chart/WeekColumns.svelte';
	import { progressData, QUESTIONS, TRUST_PARTS, type QuestionId } from '../data.svelte';

	const NBSP = ' ';
	const store = getTodayStore();
	onMount(() => store.attach());

	const q = $derived.by<QuestionId>(() => {
		const v = page.url.searchParams.get('q');
		return v && v in QUESTIONS ? (v as QuestionId) : 'progression';
	});
	const data = progressData(
		store,
		() => chartPeriod.value,
		() => chartExercise.value
	);
	const series = $derived(data.series);
	const bal = $derived(data.bal);
	const trust = $derived(data.trust);

	const TREND = { progress: 'en hausse', stable: 'stable', decline: 'en légère baisse' } as const;
	const pct = (f: number) => `${f >= 0 ? '+' : '−'}${formatNumber(Math.abs(f) * 100)}${NBSP}%`;
	const OUTCOME = { accepted: 'Gardée', modified: 'Modifiée', refused: 'Refusée' } as const;

	const sessionHref = (id: string) => `/historique?s=${encodeURIComponent(id)}`;
	function open(p: ChartProPoint) {
		void goto(resolve(asRoute(sessionHref(p.id))));
	}
	const lastDot = (pts: string) => pts.split(' ').at(-1)?.split(',').map(Number) ?? [0, 0];
	let chartEl = $state<HTMLElement>();
	function pickStall(id: string) {
		chartExercise.value = id;
		chartEl?.scrollIntoView({ block: 'nearest' });
	}
	const RECENT_SESSIONS = 8;
	const listed = $derived([...data.points].reverse());

	let muscle = $state<string | null>(null);
	const barMax = $derived(Math.max(1, ...bal.rows.map((r) => Math.max(r.avg, r.upper))));
	const bpct = (v: number) => `${Math.min(100, (100 * v) / barMax)}%`;
	const balText = (r: BalanceRow) =>
		`${r.label}${NBSP}: ${formatNumber(r.avg)} ${r.avg === 1 ? 'série' : 'séries'} par semaine, cible ${r.target} à ${r.upper}${r.below ? ', sous la cible' : ''}`;

	function back(e: MouseEvent) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		goBack('/progres');
	}
</script>

<svelte:head><title>Helio — {QUESTIONS[q]}</title></svelte:head>

<main class="dv" data-testid="progres-detail" data-q={q}>
	<header class="dv-top">
		<a
			class="dv-back press-c"
			href={resolve(asRoute('/progres'))}
			aria-label="Retour"
			data-testid="back"
			onclick={back}
		>
			<Icon name="back" />
		</a>
		<h1 class="dv-title" data-testid="title">{QUESTIONS[q]}</h1>
	</header>

	{#if !data.enough}
		<div class="dv-empty" data-testid="progres-empty">
			<div class="dv-emptyico"><Icon name="trend-up" size={40} /></div>
			<Skeleton label="Aucun progrès à afficher pour le moment" />
			<p class="dv-body">Tes progrès apparaîtront ici après quelques séances.</p>
		</div>
	{:else}
		<PeriodChips bind:value={chartPeriod.value} />

		{#if q === 'progression'}
			<div
				class="dv-pills"
				role="radiogroup"
				aria-label="Exercice"
				data-testid="exercise-pills"
				use:scrollFade={{ axis: 'x' }}
			>
				{#each data.options as o (o.id)}
					<span class="dv-pill">
						<Chip
							text
							selected={o.id === data.selected}
							testid={`pill-${o.id}`}
							onclick={() => (chartExercise.value = o.id)}
						>
							{o.name}
						</Chip>
					</span>
				{/each}
			</div>
			{#if series}
				<p class="dv-answer" data-testid="q-progress-answer">{series.answer}</p>
				<div bind:this={chartEl}>
					<ChartPro
						points={data.points}
						unit={series.unit}
						label={series.answer}
						haptics={store.settings.feedback.haptics}
						onopen={open}
						fadeKey={`${chartPeriod.value}-${data.selected}`}
						deloadWeeks={data.deloads}
						diamonds="records"
						exerciseName={series.name}
						testid="progress-chart"
					/>
				</div>
				{#if series.trend && series.weeklyChange !== null}
					<p class="dv-note" data-testid="trend">
						Tendance {TREND[series.trend]}, {pct(series.weeklyChange)} par semaine · confiance
						{series.confidence}&nbsp;sur&nbsp;5
					</p>
				{/if}
				{#if data.stalls.length > 1}
					<section class="dv-zone" data-testid="stall-list">
						<h2 class="dv-label"><Icon name="trend-up" size={18} />Ça progresse, ça stagne</h2>
						<ul class="st">
							{#each data.stalls as r (r.exerciseId)}
								{@const pts = sparkPoints(r.values, 96, 24, 3)}
								{@const dot = lastDot(pts)}
								<li>
									<button
										type="button"
										class="st-row"
										aria-pressed={r.exerciseId === data.selected}
										data-testid={`stall-${r.exerciseId}`}
										data-stable={r.stableWeeks !== null}
										onclick={() => pickStall(r.exerciseId)}
									>
										<span class="st-name">{r.name}</span>
										<span class="st-fig" aria-label={`${r.figure} sur la période`}>{r.figure}</span>
										<span class="st-sub">
											<svg class="st-spark" viewBox="0 0 96 24" aria-hidden="true">
												{#if r.values.length > 1}<polyline class="st-line" points={pts} />{/if}
												<circle class="st-dot" cx={dot[0]} cy={dot[1]} r="3" />
											</svg>
											{#if r.stableWeeks !== null}
												<span class="st-badge" data-testid="stall-badge">
													STABLE DEPUIS {r.stableWeeks}&nbsp;SEM.
												</span>
											{/if}
										</span>
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
				<section class="dv-zone">
					<h2 class="dv-label">
						<Icon name="history" size={18} />Séances {PERIOD_PHRASE[chartPeriod.value]}
					</h2>
					{#each listed.slice(0, RECENT_SESSIONS) as p (p.id)}
						<a
							class="dv-row"
							href={resolve(asRoute(sessionHref(p.id)))}
							data-testid="period-session"
						>
							<span class="dv-grow">
								<b>{formatDay(p.at)}</b>
								<span class="dv-sub">{p.detail ?? ''}</span>
							</span>
							<span class="dv-val">{formatNumber(p.y)}&nbsp;{series.unit}</span>
							{#if p.record}<span class="dv-rec" aria-label="record">◆</span>{/if}
							<Icon name="forward" />
						</a>
					{:else}
						<p class="dv-body">Aucune séance de cet exercice sur cette période.</p>
					{/each}
					{#if listed.length > RECENT_SESSIONS}
						<a class="dv-row" href={resolve(asRoute('/historique'))} data-testid="all-sessions">
							<span class="dv-grow"><b>Toutes les séances ({listed.length})</b></span>
							<Icon name="forward" />
						</a>
					{/if}
				</section>
			{/if}
		{:else if q === 'equilibre'}
			<p class="dv-answer" data-testid="q-balance-answer">{bal.headline}</p>
			{#if !bal.enough}
				<Skeleton label="Pas encore de semaine complète" />
			{:else}
				<ChartTable
					caption="Séries par semaine et par muscle, avec la cible"
					headers={[
						{ label: 'Muscle' },
						{ label: 'Séries / sem.', num: true },
						{ label: 'Cible', num: true },
						{ label: 'Sem. sous la cible', num: true }
					]}
					rows={bal.rows.map((r) => ({
						key: r.muscle,
						cells: [r.label, formatNumber(r.avg), `${r.target}–${r.upper}`, String(r.under)]
					}))}
					testid="balance"
				>
					<ul class="bl" data-testid="balance-grid">
						{#each bal.rows as r (r.muscle)}
							<li class="bl-item">
								<button
									type="button"
									class="bl-row"
									aria-expanded={muscle === r.muscle}
									aria-label={balText(r)}
									data-testid={`balance-${r.muscle}`}
									onclick={() => (muscle = muscle === r.muscle ? null : r.muscle)}
								>
									<span class="bl-head">
										<span class="bl-name">
											{#if r.below}<svg class="bl-warn" viewBox="0 0 10 10" aria-hidden="true">
													<path d="M5 1L9.5 9H.5Z" />
												</svg>{/if}{r.label}
										</span>
										<span class="bl-val">
											{formatNumber(r.avg)}<small>&nbsp;/&nbsp;{r.target}</small>
										</span>
									</span>
									<span class="bl-track" aria-hidden="true">
										<span
											class="bl-range"
											style:left={bpct(r.target)}
											style:width={`calc(${bpct(r.upper)} - ${bpct(r.target)})`}
										></span>
										<span class="bl-bar" style:width={bpct(r.avg)}></span>
									</span>
								</button>
								{#if muscle === r.muscle}
									{@const list = muscleExercises(data.sets, r.muscle, data.since)}
									<MuscleWeeks
										data={muscleWeeks(r, bal.weekStarts)}
										label={`${r.label}, séries par semaine, cible ${r.target} à ${r.upper}`}
										testid="muscle-weeks"
									/>
									<div class="bl-ex" data-testid="balance-exercises">
										{#each list as e (e.exerciseId)}
											<span class="bl-exrow"><span>{e.name}</span><b>{e.sets}</b></span>
										{:else}
											<span class="dv-sub">Aucun exercice de ce muscle sur cette période.</span>
										{/each}
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				</ChartTable>
				<p class="dv-note">
					Séries par semaine en moyenne, {PERIOD_PHRASE[chartPeriod.value]}. Bande&nbsp;: la plage
					visée. Touche un muscle pour voir ses semaines et les exercices qui comptent.
				</p>
			{/if}
		{:else if q === 'regularite'}
			<p class="dv-answer" data-testid="q-regular-answer">{data.reg.answer}</p>
			{#if data.weekColumnsFull.length}
				<p class="dv-figure">
					{data.weeksMetFull}/{data.weeksCountFull}<small>&nbsp;semaines au rythme</small>
				</p>
				<ChartTable
					caption={`Séances par semaine, objectif ${data.goal}`}
					headers={[{ label: 'Semaine du' }, { label: 'Séances', num: true }, { label: 'État' }]}
					rows={data.weekRowsFull}
					testid="weeks"
				>
					<WeekColumns
						columns={data.weekColumnsFull}
						goal={data.goal}
						label={`Séances par semaine, objectif ${data.goal}`}
						size="full"
						testid="weeks-detail"
					/>
				</ChartTable>
			{/if}
			<a class="dv-row" href={resolve(asRoute('/historique'))} data-testid="to-calendar">
				<Icon name="calendar-check" size={22} />
				<span class="dv-grow"><b>Voir le calendrier</b></span>
				<Icon name="forward" />
			</a>
		{:else}
			<p class="dv-answer" data-testid="q-coach-answer">{trust.answer}</p>
			<ChartTable
				caption="Suggestions du coach, gardées, modifiées ou refusées"
				headers={[
					{ label: 'Réponse' },
					{ label: 'Nombre', num: true },
					{ label: 'Part', num: true }
				]}
				rows={TRUST_PARTS(trust).map((p) => ({
					key: p.key,
					cells: [
						p.label,
						String(p.value),
						trust.total ? `${Math.round((100 * p.value) / trust.total)}${NBSP}%` : '—'
					]
				}))}
				testid="coach"
			>
				<SegmentBar parts={TRUST_PARTS(trust)} size="tall" testid="coach-bars" />
			</ChartTable>
			{#if trust.running.length > 1}
				<section class="dv-zone" data-testid="trust-curve">
					<h2 class="dv-label"><Icon name="coach" size={18} />Part de suggestions gardées</h2>
					<MiniLine
						values={trust.running.map((v) => Math.round(v))}
						reference={100}
						highlightBest={false}
						unit={`${NBSP}%`}
						label={`Part de suggestions gardées au fil du temps, ${Math.round(trust.running[0])}${NBSP}% puis ${Math.round(trust.running.at(-1) ?? 0)}${NBSP}%`}
					/>
				</section>
			{/if}
			<section class="dv-zone">
				<h2 class="dv-label"><Icon name="idea" size={18} />Dernières suggestions</h2>
				{#each trust.recent as s (s.id)}
					<div class="dv-row" data-testid="recent-suggestion">
						<span class="dv-grow">
							<b>{s.name ?? 'Séance'}</b>
							<span class="dv-sub">{formatDay(s.at)}{s.reason ? ` · ${s.reason}` : ''}</span>
						</span>
						<span class="dv-out {s.outcome}">{OUTCOME[s.outcome]}</span>
					</div>
				{:else}
					<p class="dv-body">Aucune suggestion sur cette période.</p>
				{/each}
			</section>
			<a class="dv-row" href={resolve(asRoute('/journal-coach'))} data-testid="to-coach-journal">
				<Icon name="coach" size={22} />
				<span class="dv-grow"><b>Journal du coach</b></span>
				<Icon name="forward" />
			</a>
		{/if}
	{/if}
</main>

<style>
	.dv {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--s-5);
		padding: 0 var(--pad) var(--s-6);
		min-width: 0;
	}
	.dv-top {
		min-height: 56px;
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding-top: var(--s-2);
	}
	.dv-back {
		flex: none;
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
	}
	.dv-back:focus-visible,
	.dv-row:focus-visible,
	.bl-row:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.dv-title {
		font: var(--t-h2);
		text-transform: uppercase;
		min-width: 0;
	}
	.dv-empty {
		display: grid;
		gap: var(--s-5);
	}
	.dv-emptyico {
		color: var(--dust);
	}
	.dv-body {
		font: var(--t-body);
		color: var(--dust);
	}
	.dv-answer {
		font: var(--t-body);
	}
	.dv-note {
		font: var(--t-small);
		color: var(--dust);
	}
	.dv-figure {
		font: 800 40px/1 var(--f-num);
	}
	.dv-figure small {
		font: var(--t-small);
		color: var(--dust);
	}
	.dv-pills {
		display: flex;
		gap: var(--s-2);
		overflow-x: auto;
		margin: 0 calc(-1 * var(--pad));
		padding: 0 var(--pad) var(--s-1);
		scroll-snap-type: x proximity;
		scrollbar-width: none;
	}
	.dv-pill {
		flex: none;
		display: flex;
		scroll-snap-align: start;
	}
	.dv-pill :global(.chip) {
		height: var(--hit-min);
		white-space: nowrap;
	}
	.dv-zone {
		display: grid;
		border-top: 1px solid var(--line);
		padding-top: var(--s-4);
	}
	.dv-label {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		padding-bottom: var(--s-2);
	}
	.dv-row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		border-bottom: 1px solid var(--line);
		text-decoration: none;
	}
	.dv-grow {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 2px;
	}
	.dv-grow b {
		font: var(--t-body);
		font-weight: 600;
	}
	.dv-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.dv-val {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.dv-rec {
		color: var(--pr-text);
	}
	.dv-out {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.dv-out.accepted {
		color: var(--bone);
	}
	.dv-out.modified {
		color: var(--coach);
	}
	.st {
		list-style: none;
		display: grid;
	}
	.st-row {
		width: 100%;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--s-1) var(--s-3);
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
	}
	.st-sub {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.st-row[aria-pressed='true'] .st-name {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
	.st-row:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.st-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: var(--t-body);
		font-weight: 600;
	}
	.st-badge {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		color: var(--dust);
		border: 1px solid var(--line);
		border-radius: var(--r-1);
		padding: 0 var(--s-2);
	}
	.st-spark {
		width: 96px;
		height: 24px;
		overflow: visible;
	}
	.st-line {
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.st-dot {
		fill: var(--bone);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.st-fig {
		font: 800 22px/1 var(--f-num);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bl {
		list-style: none;
		display: grid;
		border-top: 1px solid var(--line);
	}
	.bl-item {
		border-bottom: 1px solid var(--line);
	}
	.bl-row {
		width: 100%;
		display: grid;
		gap: var(--s-2);
		padding: var(--s-3) 0;
		min-height: var(--hit-session);
		text-align: left;
	}
	.bl-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.bl-name {
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
		font: var(--t-small);
		font-weight: 600;
	}
	.bl-warn {
		width: 12px;
		height: 12px;
		fill: var(--caution);
	}
	.bl-val {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
	}
	.bl-val small {
		font: inherit;
		color: var(--dust);
	}
	.bl-track {
		position: relative;
		height: 12px;
	}
	.bl-range {
		position: absolute;
		top: -2px;
		bottom: -2px;
		background: var(--slab-2);
		border-left: 2px solid var(--dust);
	}
	.bl-bar {
		position: absolute;
		left: 0;
		top: 2px;
		height: 8px;
		background: var(--bone);
		border-radius: 0 var(--r-2) var(--r-2) 0;
	}
	.bl-ex {
		display: grid;
		gap: var(--s-1);
		padding: 0 0 var(--s-3) var(--s-3);
		border-left: 2px solid var(--line);
		margin-bottom: var(--s-3);
	}
	.bl-exrow {
		display: flex;
		justify-content: space-between;
		font: var(--t-small);
	}
	.bl-exrow b {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
	}
</style>
