<script lang="ts">
	import { onMount } from 'svelte';
	import { pulseWith } from '$lib/device/haptics';
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { effectiveSets } from '$lib/db';
	import {
		readSeen,
		repriseDue,
		rhythm,
		rhythmLabel,
		weeklyRecap,
		RECAP_TITLE
	} from '$lib/engagement';
	import type { Muscle, Readiness } from '$lib/domain';
	import type { TodayRow } from '$lib/today';
	import { asRoute } from '$lib/settings/nav';
	import { deloadText, getTodayStore } from '$lib/today';
	import {
		Banner,
		Button,
		Chip,
		ExerciseRow,
		Icon,
		Sheet,
		STR,
		WhySheet,
		prefersReducedMotion
	} from '$lib/ui';
	import RecoveryFigure from './RecoveryFigure.svelte';

	const store = getTodayStore();
	onMount(() => store.attach());

	const view = $derived(store.view);
	let menuOpen = $state(false);

	$effect(() => {
		if (store.onboarding) void goto(resolve('/onboarding'), { replaceState: true });
	});

	// After a long absence S21 comes first, once per return (not while a session is running).
	$effect(() => {
		if (!store.ready || store.onboarding || !view || view.state.kind === 'interrupted') return;
		if (repriseDue(store.events, store.now, readSeen()).due)
			void goto(resolve('/reprise'), { replaceState: true });
	});

	const sets = $derived(effectiveSets(store.events));
	const rhythmText = $derived(
		rhythmLabel(rhythm(sets, store.events, store.now, store.settings.engagement.weeklyGoal).streak)
	);
	const recap = $derived(weeklyRecap(sets, store.events, store.equipment, store.now));

	const FORMS: { id: Readiness; label: string }[] = [
		{ id: 'fresh', label: 'En forme' },
		{ id: 'normal', label: 'Normal' },
		{ id: 'tired', label: 'Fatigué' }
	];
	const flipMs = prefersReducedMotion() ? 0 : 200;

	async function start() {
		if (await store.start()) await goto(resolve('/seance'));
	}

	function finishInterrupted() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		void goto(`${resolve('/seance/bilan')}?finir=1`);
	}

	let whyRow = $state<TodayRow | null>(null);
	let whyOpen = $state(false);
	const whySuggestion = $derived(
		view?.suggestions.find((s) => s.id === whyRow?.suggestionId) ?? null
	);
	function why(r: TodayRow) {
		whyRow = r;
		whyOpen = true;
	}

	const MENU = [
		{ href: '/reglages', label: 'Réglages' },
		{ href: '/materiel', label: 'Mon matériel' },
		{ href: '/test-voix', label: 'Test de la voix' },
		{ href: '/historique', label: 'Historique' }
	] as const;
</script>

<svelte:head><title>Helio — aujourd’hui</title></svelte:head>

{#if view}
	<main class="scroll" data-testid="today">
		<header class="head">
			<div>
				<div class="t-label">{view.dateLabel}</div>
				<div class="t-data rhythm" data-testid="week-count">
					{view.weekDone}&nbsp;/&nbsp;{view.weekTarget} séances
				</div>
				{#if rhythmText}
					<div class="t-data rhythm" data-testid="rhythm-weeks">{rhythmText}</div>
				{/if}
			</div>
			<div class="head-right">
				<button
					type="button"
					class="avatar press-c"
					aria-label="Plus d’actions"
					data-testid="avatar"
					onclick={() => (menuOpen = true)}
				>
					<Icon name="more" size={22} />
				</button>
			</div>
		</header>

		<div class="week" data-testid="week" aria-label="Semaine en cours">
			{#each view.week as c (c.day)}
				<b
					class:done={c.done}
					class:today={c.today}
					class:plan={c.planned && !c.done}
					data-testid="week-day"
					aria-label={`${c.letter}${c.done ? ', séance faite' : c.planned ? ', prévu' : ''}${c.today ? ', aujourd’hui' : ''}`}
				>
					{c.letter}
				</b>
			{/each}
		</div>

		{#if recap}
			<section class="recap" data-testid="recap">
				<div class="t-label coach">{RECAP_TITLE}</div>
				<p class="t-small" data-testid="recap-text">{recap.summary}</p>
			</section>
		{/if}

		{#if view.deloadProposal}
			<div class="block">
				<Banner variant="warning" testid="deload-proposal">
					{deloadText(view.deloadProposal)}
				</Banner>
				<div class="row-actions">
					<Button
						variant="ghost"
						testid="deload-accept"
						onclick={() => store.decideDeload('accepted')}
					>
						Alléger
					</Button>
					<Button
						variant="text"
						testid="deload-refuse"
						onclick={() => {
							pulseWith(store.settings.feedback.haptics, 'refused');
							void store.decideDeload('refused');
						}}
					>
						Pas cette semaine
					</Button>
				</div>
			</div>
		{/if}

		{#if view.state.kind === 'rest'}
			<section class="rest" data-testid="rest-day">
				<h1 class="t-h1">Jour de récupération</h1>
				<p>{view.state.text}</p>
				<p class="dust small">{view.recovery.sentence}</p>
			</section>
		{:else}
			<section data-testid="session-card">
				<div class="t-label">
					{view.state.kind === 'interrupted' ? 'Séance en cours' : 'Séance proposée'} · ~{view.plan
						.estimatedMin}&nbsp;min
				</div>
				<h1 class="t-h1 name" data-testid="session-name">{view.plan.name}</h1>

				<div class="recov" data-testid="recovery">
					<RecoveryFigure levels={view.recovery.levels as Record<Muscle, 0 | 1 | 2>} />
					<div>
						<p class="small" data-testid="recovery-sentence">{view.recovery.sentence}</p>
						<div class="legend" aria-hidden="true">
							<span><i class="l0"></i>prêt</span>
							<span><i class="l1"></i>récupère</span>
							<span><i class="l2"></i>fatigué</span>
						</div>
					</div>
				</div>

				<div class="list" data-testid="exercise-list">
					{#each view.rows.filter((r) => !r.removed) as r (r.blockId)}
						<div animate:flip={{ duration: flipMs }}>
							<ExerciseRow
								name={r.name}
								scheme={r.scheme}
								value={r.value}
								muscle={r.muscle}
								muscleIndex={r.muscleIndex}
								coach={r.coach}
								onwhy={() => why(r)}
							/>
						</div>
					{/each}
				</div>

				{#if view.note}
					<p class="note" data-testid="coach-note">{view.note.text}</p>
				{/if}
			</section>
		{/if}
	</main>

	<div class="dock">
		{#if view.state.kind === 'interrupted'}
			<Button size="xl" testid="resume" onclick={() => goto(resolve('/seance'))}>
				{view.state.label}{#if view.state.sub}<br /><small>{view.state.sub}</small>{/if}
			</Button>
			<Button variant="text" testid="finish-interrupted" onclick={finishInterrupted}>
				Terminer la séance
			</Button>
		{:else if view.state.kind === 'rest'}
			<Button variant="ghost" testid="train-anyway" onclick={() => (store.trainAnyway = true)}>
				{STR['L-24'].action}
			</Button>
		{:else}
			<div class="t-label">Ta forme aujourd’hui · facultatif</div>
			<div class="forms" role="radiogroup" aria-label="Forme du jour">
				{#each FORMS as f (f.id)}
					<Chip
						text
						selected={store.readiness === f.id}
						testid={`form-${f.id}`}
						onclick={() => store.setReadiness(f.id)}
					>
						{f.label}
					</Chip>
				{/each}
			</div>
			<div class="go">
				<a class="prepare" href={resolve(asRoute('/preparer'))} data-testid="prepare">Préparer</a>
				<Button size="xl" testid="start" disabled={store.starting} onclick={start}>Démarrer</Button>
			</div>
		{/if}
	</div>

	<WhySheet
		bind:open={whyOpen}
		suggestion={whySuggestion}
		exerciseId={whyRow?.exerciseId ?? null}
		name={whyRow?.name ?? ''}
		equipment={store.equipment}
		events={store.events}
		canResolve={false}
		fallback="Valeur reprise de ta dernière séance."
	/>

	<Sheet bind:open={menuOpen} label="Menu">
		<nav class="menu" data-testid="menu">
			{#each MENU as m (m.href)}
				<a href={resolve(asRoute(m.href))} onclick={() => (menuOpen = false)}>
					<span>{m.label}</span><Icon name="forward" size={20} />
				</a>
			{/each}
		</nav>
	</Sheet>
{/if}

<style>
	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 0 var(--pad) var(--s-3);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--s-3);
		padding: var(--s-3) 0 var(--s-4);
	}
	.head-right {
		display: flex;
		align-items: flex-end;
		gap: var(--s-2);
	}
	.head .t-label,
	.rhythm {
		white-space: nowrap;
	}
	.rhythm {
		margin-top: var(--s-1);
	}
	.week {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: var(--s-1);
		padding-bottom: var(--s-4);
	}
	.week b {
		height: 40px;
		display: grid;
		place-items: end center;
		padding-bottom: var(--s-1);
		border: 2px solid var(--line);
		border-radius: var(--r-1);
		font: var(--t-label);
		color: var(--dust);
	}
	.week b.plan {
		border-style: dashed;
	}
	.week b.done {
		background: var(--bone);
		border-color: var(--bone);
		color: var(--floor);
	}
	.week b.today {
		border-color: var(--current);
		color: var(--bone);
	}
	.week b.done.today {
		color: var(--floor);
	}
	.avatar {
		width: var(--hit-min);
		height: var(--hit-min);
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
		color: var(--bone);
	}
	.recap {
		display: grid;
		gap: var(--s-1);
		margin-bottom: var(--s-5);
	}
	.recap .coach {
		color: var(--coach);
	}
	.block {
		display: grid;
		gap: var(--s-2);
		margin-bottom: var(--s-5);
	}
	.row-actions {
		display: flex;
		gap: var(--s-2);
	}
	.name {
		margin-top: var(--s-2);
	}
	.recov {
		display: flex;
		gap: var(--s-4);
		align-items: center;
		margin-top: var(--s-4);
	}
	.small {
		font: var(--t-small);
	}
	.dust {
		color: var(--dust);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-3);
		margin-top: var(--s-2);
		font: var(--t-label);
		color: var(--dust);
	}
	.legend i {
		display: inline-block;
		width: 12px;
		height: 12px;
		margin-right: var(--s-1);
		vertical-align: -2px;
	}
	.legend .l0 {
		background: var(--recov-0);
	}
	.legend .l1 {
		background: var(--recov-1);
	}
	.legend .l2 {
		background: var(--recov-2);
	}
	.list {
		margin-top: var(--s-4);
	}
	.note {
		margin-top: var(--s-3);
		border-left: 3px solid var(--coach);
		padding-left: var(--s-3);
		font: var(--t-small);
		color: var(--coach);
	}
	.rest {
		display: grid;
		gap: var(--s-4);
		padding-top: var(--s-6);
	}
	.dock {
		flex: none;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-3) var(--pad);
	}
	.forms {
		display: flex;
		gap: var(--s-2);
	}
	.forms :global(.chip) {
		flex: 1;
		height: 48px;
	}
	.go {
		display: flex;
		gap: var(--s-2);
	}
	.go :global(.btn) {
		flex: 1;
	}
	.prepare {
		flex: none;
		width: 128px;
		min-height: var(--btn-xl);
		display: grid;
		place-items: center;
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: 800 20px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--bone);
		text-decoration: none;
	}
	.menu {
		display: grid;
	}
	.menu a {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: var(--hit-session);
		border-bottom: 1px solid var(--line);
		font: var(--t-body);
		color: var(--bone);
		text-decoration: none;
	}
</style>
