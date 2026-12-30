<script lang="ts">
	import { onMount } from 'svelte';
	import { pulseWith } from '$lib/device/haptics';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { append, appendMany } from '$lib/db';
	import { EXERCISES } from '$lib/catalog';
	import type { PickInput } from '$lib/coach-view/pick';
	import { dayEditEvent, type Entry } from '$lib/exercise-editor';
	import { coachEngine, createEnv } from '$lib/coach';
	import {
		coachContext,
		acceptFrequencyEvents,
		cycleView,
		frequencyProposal,
		getTodayStore
	} from '$lib/today';
	import { WEEK_SHORT, preferredDays } from '$lib/settings';
	import { Card, Icon, ListRow, Zone } from '$lib/ui';
	import { asRoute } from '$lib/settings/nav';
	import PlanPreviewSheet from '$lib/today/PlanPreviewSheet.svelte';
	import { previewRows } from '$lib/today';
	import { doneByDay, plannedDay, weekPlanRows } from '$lib/today/week-plan';
	import '$lib/settings/l11.css';

	const store = getTodayStore();
	onMount(() => store.attach());

	const KEPT_KEY = 'helio.plan.frequency-kept';
	let kept = $state<string | null>(null);
	onMount(() => {
		try {
			kept = localStorage.getItem(KEPT_KEY);
		} catch {
			kept = null;
		}
	});

	const view = $derived(store.view);
	const profile = $derived(store.profile);
	const cycle = $derived.by(() => {
		if (!store.ready || !profile) return null;
		const env = createEnv(
			coachContext({
				now: store.now,
				events: store.events,
				equipment: store.equipment,
				settings: store.settings
			})
		);
		return cycleView(env.deload());
	});
	const proposal = $derived(
		profile && store.ready
			? frequencyProposal(store.events, store.now, profile.sessionsPerWeek)
			: null
	);
	const proposalKey = $derived(proposal ? `${proposal.from}>${proposal.to}` : null);
	// A change of the previewed day is written once the taps settle: steppers repeat quickly.
	const SAVE_MS = 400;
	let unsaved = $state.raw<{ date: string; name: string; entries: Entry[] | null } | null>(null);
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	function save(date: string, name: string, entries: Entry[] | null) {
		// Another day's change still waiting must not be lost.
		if (unsaved && unsaved.date !== date) flush();
		unsaved = { date, name, entries };
		clearTimeout(saveTimer);
		saveTimer = setTimeout(flush, SAVE_MS);
	}
	function flush() {
		if (saveTimer === undefined || !unsaved) return;
		clearTimeout(saveTimer);
		saveTimer = undefined;
		void append(dayEditEvent(unsaved.date, unsaved.name, unsaved.entries));
	}
	onMount(() => flush);
	const pickInput = $derived<PickInput>({
		ctx: {
			now: store.now,
			events: store.events,
			catalog: EXERCISES,
			equipment: store.equipment,
			settings: store.settings
		},
		equipment: store.equipment,
		sessionId: null
	});

	// Each day of the typical week shows its own session (split by the coach), not today's repeated.
	const week = $derived.by(() => {
		if (!view || !profile) return [];
		const days = preferredDays(store.events) ?? [0, 2, 4];
		const plans = coachEngine.planWeek(
			coachContext({
				now: store.now,
				events: store.events,
				equipment: store.equipment,
				settings: store.settings
			}),
			{ availableMin: profile.sessionMinutes, count: days.length }
		);
		return weekPlanRows(days, view.week, plans).map((r) =>
			r.plan ? { ...r, ...plannedDay(r.day, r.plan, store.events, store.now, unsaved) } : r
		);
	});
	const done = $derived(doneByDay(store.events, store.now));
	let shownDay = $state<number | null>(null);
	let previewOpen = $state(false);
	const shown = $derived(week.find((r) => r.day === shownDay) ?? null);

	$effect(() => {
		if (store.ready && !store.profile)
			void goto(resolve(asRoute('/onboarding')), { replaceState: true });
	});

	async function accept() {
		if (!profile || !proposal) return;
		await appendMany(acceptFrequencyEvents(profile, proposal.to, preferredDays(store.events)));
	}

	function keep() {
		pulseWith(store.settings.feedback.haptics, 'refused');
		kept = proposalKey;
		try {
			if (proposalKey) localStorage.setItem(KEPT_KEY, proposalKey);
		} catch {
			// per-viewer convenience only
		}
	}
</script>

<svelte:head><title>Helio — plan</title></svelte:head>

<div class="l11 plan" data-testid="plan">
	<header class="top"><h1 class="t-h1 big">Plan</h1></header>
	<main class="scroll">
		{#if cycle && profile && view}
			<!-- The state of the cycle is the hero of Plan: a card, set apart from the lists -->
			<Card kicker="Cycle en cours" icon="repeat">
				<p class="card-hero" data-testid="cycle-title">
					{#if cycle.deload}
						Semaine d’allègement
					{:else if cycle.week !== null && cycle.week > cycle.total}
						Semaine {cycle.week}
					{:else}
						Semaine {cycle.week} sur {cycle.total}
					{/if}
				</p>
				<div class="cycle" data-testid="cycle" aria-hidden="true">
					{#each cycle.cells as c, i (i)}<i class={c} data-cell={c}></i>{/each}
				</div>
				<div class="t-small dust cycle-legend">
					<span>{cycle.total}&nbsp;semaines</span><span>puis allègement</span>
				</div>

				{#if proposal && kept !== proposalKey}
					<div class="note" data-testid="frequency-proposal">
						<b class="coachtxt">
							<Icon name="coach" size={18} /> Tu t’entraînes plutôt {proposal.to}&nbsp;fois par
							semaine.
						</b>
						On passe à {proposal.to}&nbsp;séances&nbsp;?
						<div class="btns">
							<button type="button" class="yes" data-testid="frequency-accept" onclick={accept}>
								Oui, passer à {proposal.to}
							</button>
							<button type="button" class="no" data-testid="frequency-keep" onclick={keep}>
								Garder {proposal.from}
							</button>
						</div>
					</div>
				{/if}
			</Card>

			<Zone label="Semaine type" icon="week" testid="week">
				{#snippet aside()}
					objectif <b data-testid="weekly-goal">{profile.sessionsPerWeek}</b>&nbsp;/&nbsp;sem.
				{/snippet}
				{#each week as r (r.day)}
					{#if r.status === 'done'}
						{@const session = done.get(r.day)}
						<ListRow
							title={session?.name ?? 'Séance'}
							sub="Fait cette semaine"
							href={session
								? `${resolve(asRoute('/historique'))}?s=${session.sessionId}`
								: undefined}
							testid="plan-day"
						>
							{#snippet lead()}
								<span class="day" data-status="done"><Icon name="done" size={20} /></span>
							{/snippet}
						</ListRow>
					{:else}
						<ListRow
							title={r.plan.name}
							sub={`${r.status === 'next' ? 'Prochaine · ' : ''}${r.plan.blocks.length}\u00a0exercices · ~${r.plan.estimatedMin}\u00a0min`}
							label={`${WEEK_SHORT[r.day]} · ${r.plan.name}, voir les exercices`}
							testid="plan-day"
							onclick={() => {
								shownDay = r.day;
								previewOpen = true;
							}}
						>
							{#snippet lead()}
								<span class="day" class:next={r.status === 'next'} data-status={r.status}>
									{WEEK_SHORT[r.day].replace('.', '')}
								</span>
							{/snippet}
						</ListRow>
					{/if}
				{/each}
			</Zone>

			<Zone>
				<ListRow
					icon="library"
					title="Bibliothèque d’exercices"
					href={resolve(asRoute('/bibliotheque'))}
					testid="to-library"
				/>
			</Zone>
		{/if}
	</main>
</div>

{#if shown?.plan}
	{@const day = shown}
	<PlanPreviewSheet
		bind:open={previewOpen}
		kicker={WEEK_SHORT[shown.day]}
		title={shown.plan.name}
		minutes={shown.plan.estimatedMin}
		rows={previewRows(shown.plan, store.equipment)}
		editor={{
			entries: day.entries,
			equipment: store.equipment,
			input: pickInput,
			haptics: store.settings.feedback.haptics,
			edited: day.edited,
			onchange: (entries) => save(day.date, day.plan.name, entries)
		}}
	/>
{/if}

<style>
	/* S15: same top margin and size as the root title of the other tab screens */
	.plan .top {
		min-height: 0;
		align-items: flex-start;
		padding-top: var(--s-4);
		padding-bottom: var(--s-2);
	}
	.big {
		flex: 1;
	}
	.plan :global(.card) {
		margin-top: var(--s-4);
	}
	.day.next {
		color: var(--bone);
		text-decoration: underline;
		text-underline-offset: var(--s-1);
	}
	.day {
		font: var(--t-label);
		font-weight: 700;
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--bone);
	}
	.cycle {
		display: flex;
		gap: var(--s-1);
		margin-top: var(--s-3);
	}
	.cycle i {
		flex: 1;
		height: 12px;
		background: var(--line);
	}
	.cycle i.done {
		background: var(--bone);
	}
	.cycle i.now {
		background: var(--current);
		outline: 2px solid var(--current);
		outline-offset: 2px;
	}
	.cycle i.light {
		background: repeating-linear-gradient(45deg, var(--dust) 0 2px, transparent 2px 5px);
	}
	.cycle-legend {
		display: flex;
		justify-content: space-between;
		margin-top: var(--s-2);
	}
	.note {
		margin-top: var(--s-6);
		line-height: 1.5;
		border-left: 3px solid var(--bone);
		padding-left: var(--s-3);
		font: var(--t-small);
	}
	.coachtxt {
		color: var(--bone);
	}
	.btns {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--s-3);
	}
	.btns button {
		flex: 1;
		min-height: 48px;
		border-radius: var(--r-2);
		font: 600 16px var(--f-txt);
	}
	.yes {
		border: 2px solid var(--outline);
	}
	.no {
		color: var(--dust);
	}
</style>
