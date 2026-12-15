<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { Chip, Icon, Skeleton } from '$lib/ui';
	import { effectiveSets } from '$lib/db';
	import { coachContext, getTodayStore } from '$lib/today';
	import {
		balance,
		coachTrust,
		exerciseOptions,
		exerciseSeries,
		findRecords,
		formatShortDate,
		regularity
	} from '$lib/progress';
	import { asRoute } from '$lib/settings/nav';
	import { formatNumber } from '$lib/ui/format';
	import ProgressChart from './ProgressChart.svelte';
	import Question from './Question.svelte';

	const MIN_SESSIONS = 3;
	const store = getTodayStore();
	onMount(() => store.attach());

	const events = $derived(store.events);
	const sets = $derived(effectiveSets(events));
	const sessionCount = $derived(new Set(sets.map((s) => s.sessionId)).size);
	const records = $derived(findRecords(sets, store.equipment));

	const options = $derived(exerciseOptions(sets));
	let picked = $state<string | null>(null);
	const selected = $derived(
		picked && options.some((o) => o.id === picked) ? picked : (options[0]?.id ?? null)
	);

	const series = $derived.by(() => {
		if (!selected || sessionCount < MIN_SESSIONS) return null;
		// The model does not read the clock: a stable "now" avoids recomputing every minute.
		const ctx = coachContext({
			now: events.at(-1)?.at ?? 0,
			events,
			equipment: store.equipment,
			settings: store.settings
		});
		return exerciseSeries(ctx, selected, {
			sets: sets.filter((s) => s.exerciseId === selected),
			recordSessions: new Set(
				records.filter((r) => r.exerciseId === selected).map((r) => r.sessionId)
			)
		});
	});
	const bal = $derived(balance(sets, store.now, store.profile?.experience ?? 'beginner'));
	const reg = $derived(regularity(sets, store.now, store.settings.engagement.weeklyGoal, events));
	const trust = $derived(coachTrust(events));

	let open = $state({ progress: true, balance: false, regular: false, coach: false });

	const NBSP = '\u00a0';
	const pct = (f: number) => `${f >= 0 ? '+' : '−'}${formatNumber(Math.abs(f) * 100)}${NBSP}%`;
	const TREND = { progress: 'en hausse', stable: 'stable', decline: 'en légère baisse' } as const;
	const WEEK_STATE = { met: 'au rythme', partial: 'séances partielles', none: 'pause' } as const;
	const weekLabel = (start: number) => `Semaine du ${formatShortDate(start)}`;
	const trustRows = $derived([
		{ key: 'accepted', label: 'Gardées', n: trust.accepted },
		{ key: 'modified', label: 'Modifiées', n: trust.modified },
		{ key: 'refused', label: 'Refusées', n: trust.refused }
	]);
	const LINKS = [
		{ href: '/historique', label: 'Historique', id: 'historique' },
		{ href: '/bibliotheque', label: 'Bibliothèque', id: 'bibliotheque' }
	];
</script>

<svelte:head><title>Helio — progrès</title></svelte:head>

<main class="wrap" data-testid="progres">
	<h1 class="t-h1 title">Progrès</h1>

	{#if !store.ready || sessionCount < MIN_SESSIONS}
		<div class="empty" data-testid="progres-empty">
			<Skeleton label="Aucun progrès à afficher pour le moment" />
			<p class="dust body">Tes progrès apparaîtront ici après quelques séances.</p>
		</div>
	{:else}
		<div class="list">
			<Question
				id="progress"
				title="Est-ce que je progresse&nbsp;?"
				answer={series?.answer ?? 'Choisis un exercice.'}
				spark={series?.points.map((p) => p.y) ?? []}
				bind:open={open.progress}
			>
				{#snippet body(table)}
					<div class="pills" role="radiogroup" aria-label="Exercice" data-testid="exercise-pills">
						{#each options as o (o.id)}
							<span class="pill">
								<Chip
									text
									selected={o.id === selected}
									testid={`pill-${o.id}`}
									onclick={() => (picked = o.id)}
								>
									{o.name}
								</Chip>
							</span>
						{/each}
					</div>
					{#if series}
						{#if table}
							<table class="t-data" data-testid="progress-table">
								<thead>
									<tr><th>Date</th><th>{series.unit}</th><th>Intervalle</th><th>Record</th></tr>
								</thead>
								<tbody>
									{#each series.points as p (p.sessionId)}
										<tr>
											<td>{p.label}</td>
											<td>{formatNumber(p.y)}</td>
											<td>{formatNumber(p.low)}–{formatNumber(p.high)}</td>
											<td>{p.record ? '◆' : ''}</td>
										</tr>
									{/each}
								</tbody>
							</table>
						{:else}
							<ProgressChart points={series.points} unit={series.unit} label={series.answer} />
						{/if}
						{#if series.trend && series.weeklyChange !== null}
							<p class="t-small dust" data-testid="trend">
								Tendance {TREND[series.trend]}, {pct(series.weeklyChange)} par semaine · confiance
								{series.confidence}&nbsp;sur&nbsp;5
							</p>
						{/if}
					{/if}
				{/snippet}
			</Question>

			<Question
				id="balance"
				title="Suis-je équilibré&nbsp;?"
				answer={bal.answer}
				spark={bal.totals}
				bind:open={open.balance}
			>
				{#snippet body(table)}
					{#if !bal.enough}
						<Skeleton label="Pas encore de semaine complète" />
					{:else if table}
						<table class="t-data" data-testid="balance-table">
							<thead>
								<tr>
									<th>Muscle</th>
									{#each bal.weekStarts as w (w)}<th>{formatShortDate(w)}</th>{/each}
									<th>Cible</th>
								</tr>
							</thead>
							<tbody>
								{#each bal.rows as r (r.muscle)}
									<tr>
										<td>{r.label}</td>
										{#each r.weeks as n, i (i)}<td>{n}</td>{/each}
										<td>{r.target}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					{:else}
						<div class="bal" data-testid="balance-grid">
							{#each bal.rows as r (r.muscle)}
								<div class="brow">
									<span class="mname">
										<i class="dot" style:background={`var(--m-${r.index})`} aria-hidden="true"></i>
										{r.label}
									</span>
									{#each r.weeks as n, i (i)}
										<span class="cell" class:met={n >= r.target} title={`${n} sur ${r.target}`}>
											{n}
										</span>
									{/each}
								</div>
							{/each}
						</div>
						<p class="t-small dust">
							Séries par semaine, de la plus ancienne à la dernière. Case pleine : cible atteinte (6
							à 10 séries pour les grands muscles).
						</p>
					{/if}
				{/snippet}
			</Question>

			<Question
				id="regular"
				title="Suis-je régulier&nbsp;?"
				answer={reg.answer}
				spark={reg.cells.map((c) => c.sessions)}
				bind:open={open.regular}
			>
				{#snippet body(table)}
					{#if table}
						<table class="t-data" data-testid="regular-table">
							<thead><tr><th>Semaine</th><th>Séances</th><th>État</th></tr></thead>
							<tbody>
								{#each [...reg.cells].reverse() as c (c.start)}
									<tr>
										<td>{weekLabel(c.start)}</td>
										<td>{c.sessions}</td>
										<td>{WEEK_STATE[c.state]}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					{:else}
						<div class="weeks" role="img" aria-label={reg.answer} data-testid="weeks-grid">
							{#each reg.cells as c (c.start)}
								<span
									class="wk {c.state}"
									class:now={c.current}
									data-state={c.state}
									title={`${weekLabel(c.start)} : ${WEEK_STATE[c.state]}`}
								></span>
							{/each}
						</div>
						<p class="t-small dust legend">
							<span><i class="wk met"></i> au rythme</span>
							<span><i class="wk partial"></i> en partie</span>
							<span><i class="wk none"></i> pause</span>
						</p>
					{/if}
				{/snippet}
			</Question>

			<Question
				id="coach"
				title="Le coach a-t-il raison&nbsp;?"
				answer={trust.answer}
				spark={trust.running}
				bind:open={open.coach}
			>
				{#snippet body(table)}
					{#if trust.total === 0}
						<Skeleton variant="list" rows={2} label="Aucune suggestion pour le moment" />
					{:else if table}
						<table class="t-data" data-testid="coach-table">
							<thead><tr><th>Suggestions</th><th>Nombre</th></tr></thead>
							<tbody>
								{#each trustRows as r (r.key)}<tr><td>{r.label}</td><td>{r.n}</td></tr>{/each}
							</tbody>
						</table>
					{:else}
						<div class="trust" data-testid="coach-bars">
							{#each trustRows as r (r.key)}
								<div class="trow">
									<span class="tl">{r.label}</span>
									<span class="track">
										<span class="bar {r.key}" style:width={`${(100 * r.n) / trust.total}%`}></span>
									</span>
									<span class="tn t-data">{r.n}</span>
								</div>
							{/each}
						</div>
					{/if}
					<a class="link" href={resolve(asRoute('/journal-coach'))} data-testid="to-coach-journal">
						Journal du coach <Icon name="forward" />
					</a>
				{/snippet}
			</Question>
		</div>
	{/if}

	<nav class="more" aria-label="Plus">
		{#each LINKS as l (l.id)}
			<a class="link" href={resolve(asRoute(l.href))} data-testid={`link-${l.id}`}>
				{l.label}
				<Icon name="forward" />
			</a>
		{/each}
	</nav>
</main>

<style>
	.wrap {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
		padding: var(--s-4) var(--pad);
	}
	.title {
		font-size: 40px;
	}
	.body {
		font: var(--t-body);
	}
	.empty {
		display: grid;
		gap: var(--s-5);
	}
	.list {
		border-top: 1px solid var(--line);
	}
	.pills {
		display: flex;
		gap: var(--s-2);
		overflow-x: auto;
		padding-bottom: var(--s-1);
		scroll-snap-type: x proximity;
	}
	.pill {
		flex: none;
		display: flex;
		scroll-snap-align: start;
	}
	.pill :global(.chip) {
		height: var(--hit-min);
		white-space: nowrap;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		text-align: left;
		padding: var(--s-1) var(--s-2) var(--s-1) 0;
	}
	td {
		padding: var(--s-2) var(--s-2) var(--s-2) 0;
		border-top: 1px solid var(--line);
	}
	.bal {
		display: grid;
		gap: var(--s-2);
	}
	.brow {
		display: grid;
		grid-template-columns: 1fr repeat(4, 40px);
		gap: var(--s-1);
		align-items: center;
	}
	.mname {
		font: var(--t-small);
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: var(--s-1);
	}
	.cell {
		height: 32px;
		display: grid;
		place-items: center;
		border: 2px dashed var(--mute);
		border-radius: var(--r-1);
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	.cell.met {
		border: 2px solid var(--bone);
		background: var(--bone);
		color: var(--floor);
	}
	.weeks {
		display: grid;
		grid-template-columns: repeat(13, 1fr);
		gap: var(--s-1);
	}
	.wk {
		display: block;
		aspect-ratio: 1;
		border-radius: var(--r-1);
		border: 2px solid var(--bone);
	}
	i.wk {
		display: inline-block;
		width: 16px;
		height: 16px;
		vertical-align: -3px;
	}
	.wk.met {
		background: var(--bone);
	}
	.wk.partial {
		background: linear-gradient(to top, var(--bone) 50%, transparent 50%);
	}
	.wk.none {
		background: transparent;
		border: 2px solid var(--line);
	}
	.wk.now {
		outline: 2px solid var(--coach);
		outline-offset: 1px;
	}
	.legend {
		display: flex;
		gap: var(--s-4);
		flex-wrap: wrap;
	}
	.trust {
		display: grid;
		gap: var(--s-3);
	}
	.trow {
		display: grid;
		grid-template-columns: 96px 1fr 32px;
		align-items: center;
		gap: var(--s-3);
	}
	.tl {
		font: var(--t-small);
	}
	.track {
		height: 16px;
		border: 2px solid var(--line);
		border-radius: var(--r-1);
	}
	.bar {
		display: block;
		height: 100%;
	}
	.bar.accepted {
		background: var(--bone);
	}
	.bar.modified {
		background: var(--coach);
	}
	.bar.refused {
		background: repeating-linear-gradient(45deg, var(--dust) 0 3px, transparent 3px 6px);
	}
	.tn {
		text-align: right;
	}
	.link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
		font: var(--t-body);
		font-weight: 600;
	}
	.more {
		display: grid;
	}
	.link:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
