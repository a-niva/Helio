<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { appendMany } from '$lib/db';
	import type { NewEvent } from '$lib/domain';
	import { takeAdded } from '$lib/past/added';
	import { dayKey, parseDay } from '$lib/past/days';
	import { asRoute } from '$lib/settings/nav';
	import { Button, Icon, Sheet, Skeleton, Stepper, TextAction, Toast, Zone } from '$lib/ui';
	import { getTodayStore } from '$lib/today';
	import {
		addMonths,
		buildHistory,
		calendarMonth,
		monthStart,
		plural,
		startOfDay,
		type CalendarDay,
		type HistoryExercise,
		type HistorySession
	} from '$lib/progress';
	import { preferredDays } from '$lib/settings';
	import { fmtDateLong } from '$lib/ui/format';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const NBSP = '\u00a0';
	const store = getTodayStore();
	onMount(() => store.attach());

	/** Sessions removed on screen, written to the journal when the 5 s undo window closes. */
	let removed = $state<HistorySession | null>(null);
	let hidden = $state<string[]>([]);

	const all = $derived(buildHistory(store.events, store.equipment));
	const sessions = $derived(all.filter((s) => !hidden.includes(s.sessionId)));

	// Month shown and day picked: the session asked by ?s=, else the most recent one.
	let pickedMonth = $state<number | null>(null);
	let pickedDay = $state<number | null>(null);
	const target = $derived.by(() => {
		const id = page.url.searchParams.get('s');
		return (id && all.find((s) => s.sessionId === id)) || all[0] || null;
	});
	const monthAt = $derived(pickedMonth ?? monthStart(target?.startedAt ?? store.now));
	const day = $derived(
		pickedDay ??
			(target && monthStart(target.startedAt) === monthAt ? startOfDay(target.startedAt) : null)
	);
	const lastMonth = $derived(monthStart(store.now));
	const month = $derived(
		calendarMonth({
			at: monthAt,
			now: store.now,
			sessions,
			plannedDays: preferredDays(store.events),
			goal: store.settings.engagement.weeklyGoal
		})
	);
	const picked = $derived(month.weeks.flat().find((d) => d.inMonth && d.at === day) ?? null);
	const addHref = $derived.by(() => {
		const jour = picked && parseDay(dayKey(picked.at), store.now);
		return resolve(asRoute(jour ? `/ajouter?jour=${jour}` : '/ajouter'));
	});
	/** The legend only names what the month draws. */
	const drawn = $derived.by(() => {
		const days = month.weeks.flat().filter((d) => d.inMonth);
		return {
			done: days.some((d) => d.state === 'done'),
			record: days.some((d) => d.state === 'record'),
			today: days.some((d) => d.today),
			planned: days.some((d) => d.planned)
		};
	});
	const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

	function go(delta: number) {
		const next = addMonths(monthAt, delta);
		if (next > lastMonth) return;
		pickedMonth = next;
		pickedDay = -1;
	}
	function pick(d: CalendarDay) {
		pickedMonth = monthAt;
		pickedDay = d.at;
	}

	// Horizontal swipe on the grid changes month; vertical moves keep scrolling the page.
	let swipe: { x: number; y: number } | null = null;
	function swipeEnd(e: PointerEvent) {
		if (!swipe) return;
		const dx = e.clientX - swipe.x;
		const dy = e.clientY - swipe.y;
		swipe = null;
		if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
	}

	// Correction sheet: one exercise of the open session, values kept as a draft until « Enregistrer ».
	let editing = $state<HistoryExercise | null>(null);
	let sheetOpen = $state(false);
	let draft = $state<Record<string, number>>({});

	function edit(ex: HistoryExercise) {
		editing = ex;
		draft = {};
		sheetOpen = true;
	}

	const value = (s: HistoryExercise['sets'][number]) =>
		s.result.mode === 'isometric' ? (s.result.holdS ?? 0) : (s.result.reps ?? 0);

	async function saveCorrections() {
		if (!editing) return;
		const events: NewEvent[] = [];
		for (const s of editing.sets) {
			const v = draft[s.eventId];
			if (v === undefined || v === value(s)) continue;
			events.push({
				type: 'SetCorrected',
				payload: {
					setEventId: s.eventId,
					patch: s.result.mode === 'isometric' ? { holdS: v } : { reps: v },
					channel: 'tap'
				}
			});
		}
		if (events.length) await appendMany(events);
		sheetOpen = false;
	}

	async function commitRemoval(s: HistorySession) {
		// No « delete » event exists: every set of the session is undone, the journal stays append-only.
		const events: NewEvent[] = s.exercises.flatMap((ex) =>
			ex.sets.map((x) => ({
				type: 'SetUndone' as const,
				payload: { setEventId: x.eventId, channel: 'tap' as const }
			}))
		);
		await appendMany(events);
		hidden = hidden.filter((id) => id !== s.sessionId);
	}

	function remove(s: HistorySession) {
		if (removed) void commitRemoval(removed);
		removed = s;
		hidden = [...hidden, s.sessionId];
	}

	function undoRemoval() {
		if (removed) hidden = hidden.filter((id) => id !== removed!.sessionId);
		removed = null;
	}

	function expire() {
		if (removed) void commitRemoval(removed);
		removed = null;
	}

	// The session just recorded on /ajouter can be taken back for 5 s.
	let added = $state(takeAdded());

	function undoAdded() {
		const s = all.find((x) => x.sessionId === added);
		added = null;
		if (!s) return;
		hidden = [...hidden, s.sessionId];
		void commitRemoval(s);
	}

	onDestroy(() => {
		if (removed) void commitRemoval(removed);
	});
</script>

<svelte:head><title>Helio — historique</title></svelte:head>

<div class="l11" data-testid="historique">
	<TopBar title="Historique" backHref="/progres" testid="title" />
	<div class="scroll">
		{#if store.ready && sessions.length === 0}
			<div class="empty" data-testid="history-empty">
				<span class="empty-ico"><Icon name="history" size={40} /></span>
				<Skeleton variant="list" rows={3} label="Aucune séance pour le moment" />
				<p class="body">Tes séances apparaîtront ici.</p>
				<TextAction label="Ajouter une séance" testid="add-past" href={addHref} />
			</div>
		{:else if store.ready}
			<section class="cal" aria-label="Calendrier des séances">
				<header class="cal-nav">
					<button
						type="button"
						class="cal-arrow"
						aria-label="Mois précédent"
						data-testid="cal-prev"
						onclick={() => go(-1)}
					>
						<Icon name="back" />
					</button>
					<h2 class="cal-title" aria-live="polite" data-testid="cal-title">{month.title}</h2>
					<button
						type="button"
						class="cal-arrow"
						aria-label="Mois suivant"
						data-testid="cal-next"
						disabled={addMonths(monthAt, 1) > lastMonth}
						onclick={() => go(1)}
					>
						<Icon name="forward" />
					</button>
				</header>
				<div class="cal-head" aria-hidden="true">
					{#each WEEKDAYS as w, i (i)}<span>{w}</span>{/each}
				</div>
				<div
					class="cal-grid"
					role="group"
					aria-label={month.title}
					data-testid="calendar"
					onpointerdown={(e) => (swipe = { x: e.clientX, y: e.clientY })}
					onpointerup={swipeEnd}
					onpointercancel={() => (swipe = null)}
				>
					{#each month.weeks as week, wi (wi)}
						<div class="cal-week">
							{#each week as d (d.at)}
								{#if d.inMonth}
									<button
										type="button"
										class="cal-day {d.state}"
										class:today={d.today}
										class:planned={d.planned}
										class:future={d.future}
										aria-label={d.label}
										aria-pressed={d.at === day}
										data-state={d.state}
										data-day={d.day}
										data-testid="cal-day"
										onclick={() => pick(d)}
									>
										<span class="cal-sq">
											<span class="cal-n">{d.day}</span>{#if d.state === 'record'}<i
													class="cal-diamond"
												></i>{/if}
										</span>
									</button>
								{:else}
									<span class="cal-out" aria-hidden="true"></span>
								{/if}
							{/each}
						</div>
					{/each}
				</div>
				<p class="cal-keys" aria-hidden="true">
					{#if drawn.done}<span><i class="cal-key done"></i>séance</span>{/if}
					{#if drawn.record}
						<span><i class="cal-key record"><i class="cal-diamond"></i></i>séance avec record</span>
					{/if}
					{#if drawn.today}<span><i class="cal-key today"></i>aujourd’hui</span>{/if}
					{#if drawn.planned}<span><i class="cal-key planned"></i>prévue</span>{/if}
				</p>
				<p class="cal-summary" data-testid="month-summary">{month.summary.text}</p>
			</section>

			{#if picked}
				<Zone label={fmtDateLong(picked.at)} icon="calendar-check" testid="day-detail">
					{#each picked.sessions as s (s.sessionId)}
						<div class="sess" data-testid="session-detail">
							<div class="sess-head">
								<b>{s.name}</b>
								<span class="sub t-data meta">
									<Icon name="clock" size={16} />{s.minutes}{NBSP}min · {s.setCount}{NBSP}{plural(
										s.setCount,
										'série',
										'séries'
									)}
								</span>
								{#if s.records > 0}
									<span class="rec" data-testid="session-records">
										◆ {s.records}{NBSP}{plural(s.records, 'record', 'records')}
									</span>
								{/if}
							</div>
							{#each s.exercises as ex (ex.exerciseId)}
								<div class="row">
									<span class="grow">
										<b>{ex.name}</b>
										<span class="sub t-data">
											{ex.summary}
											{#if ex.record}<span class="rec" data-testid="exercise-record">
													◆ record
												</span>{/if}
										</span>
									</span>
									<TextAction
										label="Corriger"
										align="end"
										testid="correct"
										onclick={() => edit(ex)}
									/>
								</div>
							{/each}
							<TextAction
								label="Supprimer cette séance"
								tone="danger"
								testid="delete-session"
								onclick={() => remove(s)}
							/>
						</div>
					{:else}
						<p class="body dust" data-testid="day-empty">
							{picked.planned ? 'Séance prévue ce jour-là.' : 'Aucune séance ce jour-là.'}
						</p>
					{/each}
				</Zone>
			{/if}
			<div class="add-past">
				<TextAction label="Ajouter une séance" testid="add-past" href={addHref} />
			</div>
		{/if}
	</div>
</div>

<Sheet bind:open={sheetOpen} label="Corriger les séries" title={editing?.name}>
	{#if editing}
		<div class="sets">
			{#each editing.sets as s, i (s.eventId)}
				<div class="label">
					Série {i + 1}
					{#if s.corrected}· corrigée{/if}
				</div>
				<Stepper
					label={s.result.mode === 'isometric' ? `Durée, série ${i + 1}` : `Reps, série ${i + 1}`}
					unit={s.result.mode === 'isometric' ? 's' : undefined}
					bind:value={() => draft[s.eventId] ?? value(s), (v) => (draft[s.eventId] = v)}
					min={0}
					max={s.result.mode === 'isometric' ? 600 : 99}
				/>
			{/each}
			<Button variant="primary" testid="save-corrections" onclick={() => void saveCorrections()}>
				Enregistrer
			</Button>
		</div>
	{/if}
</Sheet>

{#if removed}
	<Toast message="Séance supprimée" onundo={undoRemoval} onexpire={expire} />
{:else if added}
	<Toast message="Séance ajoutée" onundo={undoAdded} onexpire={() => (added = null)} />
{/if}

<style>
	.cal {
		display: grid;
		gap: var(--s-4);
		padding-top: var(--s-3);
	}
	.cal-nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--s-2);
	}
	.cal-arrow {
		width: var(--hit-session);
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: var(--r-1);
	}
	.cal-arrow:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.cal-title {
		font: var(--t-h2);
		text-transform: uppercase;
		text-align: center;
	}
	.cal-head,
	.cal-week {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
	}
	.cal-head span {
		font: var(--t-label);
		color: var(--dust);
		text-align: center;
	}
	.cal-grid {
		touch-action: pan-y;
	}
	.cal-day,
	.cal-out {
		aspect-ratio: 1;
		padding: 2px;
		display: block;
	}
	.cal-sq {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		background: var(--slab);
		border-radius: var(--r-1);
		transition: background-color var(--d-2);
	}
	.cal-n {
		position: absolute;
		top: 4px;
		left: 5px;
		font: var(--t-label);
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	.done .cal-sq {
		background: var(--bone);
	}
	.record .cal-sq {
		background: var(--pr);
	}
	.done .cal-n,
	.record .cal-n {
		color: var(--floor);
	}
	.future .cal-sq {
		background: transparent;
	}
	.planned .cal-sq {
		border: 2px dashed var(--dust);
	}
	.today .cal-sq {
		box-shadow: inset 0 0 0 2px var(--bone);
	}
	.today .cal-n {
		color: var(--bone);
	}
	.today.done .cal-sq,
	.today.record .cal-sq {
		box-shadow:
			inset 0 0 0 2px var(--bone),
			inset 0 0 0 4px var(--floor);
	}
	.today.done .cal-n,
	.today.record .cal-n {
		color: var(--floor);
	}
	/* R5: a chosen day is filled with --bone; a day already filled keeps its fill and gets a --floor ring */
	.cal-day[aria-pressed='true'] .cal-sq {
		background: var(--selected);
	}
	.cal-day[aria-pressed='true'] .cal-n {
		color: var(--floor);
	}
	.cal-day.record[aria-pressed='true'] .cal-sq {
		background: var(--pr);
	}
	.cal-day.done[aria-pressed='true'] .cal-sq,
	.cal-day.record[aria-pressed='true'] .cal-sq {
		box-shadow: inset 0 0 0 3px var(--floor);
	}
	.cal-day:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -1px;
	}
	.cal-keys {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-1) var(--s-4);
		font: var(--t-small);
		color: var(--dust);
	}
	.cal-keys span {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
	}
	.cal-key {
		width: 12px;
		height: 12px;
		border-radius: var(--r-1);
	}
	.cal-key.done {
		background: var(--bone);
	}
	.cal-key.record {
		position: relative;
		background: var(--pr);
	}
	.cal-diamond {
		position: absolute;
		right: 3px;
		bottom: 3px;
		width: 8px;
		height: 8px;
		background: var(--floor);
		clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
	}
	.cal-key .cal-diamond {
		right: 1px;
		bottom: 1px;
		width: 6px;
		height: 6px;
	}
	.cal-key.today {
		box-shadow: inset 0 0 0 2px var(--bone);
	}
	.cal-key.planned {
		border: 2px dashed var(--dust);
	}
	.cal-summary {
		font: var(--t-body);
		padding: var(--s-3) 0 0;
	}
	.add-past {
		margin-top: var(--gap-section);
	}
	.meta {
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
	}
	.empty-ico {
		color: var(--dust);
	}
	.sess {
		display: grid;
		padding: var(--s-3) 0 0 var(--s-3);
		border-left: 2px solid var(--line);
	}
	.sess-head {
		display: grid;
		gap: var(--s-1);
		padding-bottom: var(--s-2);
	}
	.sess-head b {
		font: var(--t-body);
		font-weight: 600;
	}
	.grow {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: var(--s-1);
	}
	.sess .row > :global(.btn) {
		flex: none;
		width: auto;
	}
	.rec {
		color: var(--pr-text);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
	}
	.empty {
		margin-top: var(--s-6);
		display: grid;
		gap: var(--s-5);
	}
	.body {
		font: var(--t-body);
	}
	.sets {
		display: grid;
		gap: var(--s-3);
		padding-bottom: var(--s-4);
	}
	.label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
	}
</style>
