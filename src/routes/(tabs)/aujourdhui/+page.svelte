<script lang="ts">
	import { onMount } from 'svelte';
	import { pulseWith } from '$lib/device/haptics';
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
	import type { Readiness } from '$lib/domain';
	import { asRoute } from '$lib/settings/nav';
	import { deloadText, getTodayStore } from '$lib/today';
	import SessionSheet from '$lib/today/SessionSheet.svelte';
	import PlanPreviewSheet from '$lib/today/PlanPreviewSheet.svelte';
	import BackupNudge from '$lib/today/BackupNudge.svelte';
	import NotifyNudge from '$lib/today/NotifyNudge.svelte';
	import { dismissOptIn, optInDue, readOptInDismissed } from '$lib/notify/optin';
	import { notificationsSupported, permission } from '$lib/notify/show';
	import { backupNudgeDue, postpone, readPostponed } from '$lib/today/backup-nudge';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { Banner, Button, Chip, CoachBadge, Icon, Sheet, STR, TextAction } from '$lib/ui';

	const store = getTodayStore();
	onMount(() => store.attach());

	const view = $derived(store.view);
	let menuOpen = $state(false);
	let sessionOpen = $state(false);
	let previewOpen = $state(false);
	let postponedAt = $state(readPostponed());
	let optInClosed = $state(readOptInDismissed());
	const optIn = $derived(
		store.ready &&
			optInDue({
				events: store.events,
				settings: store.settings,
				dismissed: optInClosed,
				permission: permission(),
				supported: notificationsSupported()
			})
	);
	const backupDue = $derived(
		store.ready && backupNudgeDue(store.settings, store.now, store.events, postponedAt)
	);

	// /preparer redirects here with ?seance=1: open the sheet, then drop the query.
	$effect(() => {
		if (page.url.searchParams.get('seance') !== '1') return;
		sessionOpen = true;
		replaceState(resolve('/aujourdhui'), page.state);
	});
	// PWA shortcut « Séance libre » (?libre=1): a free session, or back to the one running.
	$effect(() => {
		if (page.url.searchParams.get('libre') !== '1' || !store.ready || !view) return;
		if (view.state.kind === 'interrupted') void goto(resolve('/seance'), { replaceState: true });
		else void goFree(true);
	});
	// « Version courte » on the daily reminder (?court=1): 20 minutes, sheet open.
	// Once: replaceState leaves page.url as it was, so the query alone would apply it again.
	let shortApplied = false;
	$effect(() => {
		if (shortApplied || page.url.searchParams.get('court') !== '1') return;
		if (!store.ready || !view) return;
		shortApplied = true;
		replaceState(resolve('/aujourdhui'), page.state);
		if (view.state.kind === 'interrupted') return;
		store.availableMin = 20;
		store.trainAnyway = true;
		sessionOpen = true;
	});
	const exCount = $derived(view?.plan.blocks.length ?? 0);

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

	async function start() {
		if (await store.start()) await goto(resolve('/seance'));
	}

	async function goFree(replace = false) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		await goto(`${resolve('/seance')}?libre`, { replaceState: replace });
	}

	function finishInterrupted() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string
		void goto(`${resolve('/seance/bilan')}?finir=1`);
	}

	let deloadOpen = $state(false);

	const MENU = [
		{ href: '/ajouter', label: 'Ajouter une séance passée', icon: 'add' },
		{ href: '/entrainement', label: 'Mon entraînement', icon: 'week' },
		{ href: '/reglages', label: 'Réglages', icon: 'settings' },
		{ href: '/materiel', label: 'Mon matériel', icon: 'equipment' },
		{ href: '/test-voix', label: 'Test de la voix', icon: 'mic' },
		{ href: '/historique', label: 'Historique', icon: 'history' }
	] as const;
</script>

<svelte:head><title>Helio — aujourd’hui</title></svelte:head>

{#snippet adjustmentLine()}
	{#if view?.adjustment}
		<p class="tj-line tj-adjust" data-testid="adjustment">
			<Icon name="coach" size={20} /><span>{view.adjustment}</span>
		</p>
	{/if}
{/snippet}

{#snippet nextLink()}
	<button
		type="button"
		class="tj-line tj-prepare"
		data-testid="preview-next"
		onclick={() => (previewOpen = true)}
	>
		<span class="tj-lead"><Icon name="list" size={20} />Voir la prochaine séance</span>
		<Icon name="forward" size={20} />
	</button>
{/snippet}

{#snippet deloadBlock()}
	{#if view?.deloadProposal}
		<div class="tj-deload" data-testid="deload-block">
			<button
				type="button"
				class="tj-line"
				aria-expanded={deloadOpen}
				data-testid="deload-toggle"
				onclick={() => (deloadOpen = !deloadOpen)}
			>
				<span class="tj-lead"><Icon name="energy" size={20} />Semaine plus légère proposée</span>
				<span class="tj-chev" class:open={deloadOpen} aria-hidden="true">
					<Icon name="forward" size={20} />
				</span>
			</button>
			{#if deloadOpen}
				<Banner variant="warning" testid="deload-proposal">
					{deloadText(view.deloadProposal)}
				</Banner>
				<div class="tj-actions">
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
			{/if}
		</div>
	{/if}
{/snippet}

{#if view}
	<main class="scroll" data-testid="today">
		<header class="head">
			<div>
				<div class="t-label">{view.dateLabel}</div>
				<div class="t-small rhythm" data-testid="week-count">
					{view.weekDone}&nbsp;séance{view.weekDone > 1 ? 's' : ''} cette semaine · objectif {view.weekTarget}
				</div>
				{#if rhythmText}
					<div class="t-small rhythm" data-testid="rhythm-weeks">{rhythmText}</div>
				{/if}
			</div>
			<button
				type="button"
				class="avatar press-c"
				aria-label="Plus d’actions"
				data-testid="avatar"
				onclick={() => (menuOpen = true)}
			>
				<Icon name="more" size={22} />
			</button>
		</header>

		<div class="week" data-testid="week" aria-label="Semaine en cours">
			{#each view.week as c (c.day)}
				<b
					class:done={c.done}
					class:today={c.today}
					class:plan={c.planned && !c.done && !c.short}
					class:short={c.short}
					data-testid="week-day"
					aria-label={`${c.letter}${c.done ? ', séance faite' : c.short ? ', séance courte' : c.planned ? ', prévu' : ''}${c.today ? ', aujourd’hui' : ''}`}
				>
					{c.letter}
				</b>
			{/each}
		</div>

		{#if recap}
			<section class="recap" data-testid="recap">
				<div class="t-label coach recap-title">
					<Icon name="trophy" size={18} />{RECAP_TITLE}
				</div>
				<div class="t-small" data-testid="recap-text">
					<p>{recap.summary}</p>
					{#each recap.adjustments as a (a.label)}
						<p class="recap-label">{a.label}</p>
						{#each a.names as name (name)}<p>{name}</p>{/each}
					{/each}
				</div>
			</section>
		{/if}

		<div class="gap"></div>

		{#if view.state.kind === 'done'}
			<section class="tj-rest" data-testid="done-day">
				<div class="tj-restico"><Icon name="done" size={36} /></div>
				<div class="t-label">{view.state.name}</div>
				<h1 class="tj-name">Fait pour aujourd’hui</h1>
				<p class="tj-meta" data-testid="done-meta">
					{view.state.sets}&nbsp;{view.state.sets > 1 ? 'séries' : 'série'} · {view.state
						.minutes}&nbsp;min
				</p>
				<p class="t-small dust">
					Prochaine&nbsp;: {view.state.nextDay} · {view.plan.name}
				</p>
			</section>
			<div class="tj-zone">
				{@render adjustmentLine()}
				{@render deloadBlock()}
				{@render nextLink()}
				<button
					type="button"
					class="tj-line tj-prepare"
					data-testid="free-session-done"
					onclick={() => void goFree(false)}
				>
					<span class="tj-lead"><Icon name="dumbbell" size={20} />Séance libre</span>
					<Icon name="forward" size={20} />
				</button>
				<div class="tj-free">
					<TextAction
						label="M’entraîner encore"
						testid="train-again"
						onclick={() => (store.trainAnyway = true)}
					/>
				</div>
			</div>
		{:else if view.state.kind === 'rest'}
			<section class="tj-rest" data-testid="rest-day">
				<div class="tj-restico"><Icon name="rest" size={36} /></div>
				<div class="t-label">Aujourd’hui</div>
				<h1 class="tj-name">Repos aujourd’hui</h1>
				{#if view.state.catchUp}
					<p class="tj-meta" data-testid="catch-up">{view.plan.name} t’attend, si tu veux.</p>
				{:else}
					<p class="tj-meta">Prochaine&nbsp;: {view.state.nextDay} · {view.plan.name}</p>
				{/if}
				<p class="t-small dust">{view.recovery.sentence}</p>
			</section>
			<div class="tj-zone">
				{@render adjustmentLine()}
				{@render deloadBlock()}
				<Button
					variant={view.state.catchUp ? 'primary' : 'ghost'}
					testid="train-anyway"
					onclick={() => (store.trainAnyway = true)}
				>
					{view.state.catchUp ? 'La faire aujourd’hui' : STR['L-24'].action}
				</Button>
				{@render nextLink()}
				<div class="tj-free">
					<TextAction
						label={STR['L-34'].free}
						testid="free-session-rest"
						onclick={() => goFree()}
					/>
				</div>
			</div>
		{:else}
			<section data-testid="session-card" class="tj-wrap">
				{#if view.state.kind === 'interrupted'}
					<button
						type="button"
						class="tj-card"
						data-testid="resume"
						aria-label={`Reprendre la séance : ${view.state.name}${view.state.sub ? `, ${view.state.sub}` : ''}`}
						onclick={() => goto(resolve('/seance'))}
					>
						<span class="tj-kicker"><Icon name="timer" size={18} />Séance en cours</span>
						<span class="tj-name" data-testid="session-name">{view.state.name}</span>
						<span class="tj-meta">{view.state.sub ?? `${view.plan.estimatedMin}\u00a0min`}</span>
						<span class="tj-go">
							{view.state.label}
							<Icon name="play" size={24} />
						</span>
					</button>
				{:else}
					<button
						type="button"
						class="tj-card"
						data-testid="start"
						disabled={store.starting}
						aria-label={`Démarrer : ${view.plan.name}, ${view.plan.estimatedMin} min, ${exCount} ${exCount > 1 ? 'exercices' : 'exercice'}`}
						onclick={start}
					>
						<span class="tj-kicker"><Icon name="dumbbell" size={18} />Prochaine séance</span>
						<span class="tj-name" data-testid="session-name">{view.plan.name}</span>
						<span class="tj-meta">
							{view.plan.estimatedMin}&nbsp;min · {exCount}&nbsp;{exCount > 1
								? 'exercices'
								: 'exercice'}
						</span>
						<span class="tj-go">
							Démarrer
							<Icon name="play" size={24} />
						</span>
					</button>
				{/if}

				{#if view.state.kind === 'interrupted'}
					<div class="tj-zone">
						{@render deloadBlock()}
						<Button variant="text" testid="finish-interrupted" onclick={finishInterrupted}>
							Terminer la séance
						</Button>
					</div>
				{:else}
					<div class="tj-zone" data-testid="coach-zone">
						{#if view.change}
							<p class="tj-line tj-change" data-testid="coach-change">
								<span>{view.change.lead}</span>
								<CoachBadge text={view.change.badge} />
							</p>
						{/if}
						{@render adjustmentLine()}
						{#if view.tiredLine}
							<p class="tj-line" data-testid="tired-line">{view.tiredLine}</p>
						{/if}
						{@render deloadBlock()}
						<div class="tj-form">
							<div class="tj-formhead">
								<span class="t-label tj-icon">
									<Icon name="energy" size={18} />Ta forme du jour
								</span>
								<span class="t-label">facultatif</span>
							</div>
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
						</div>
						<button
							type="button"
							class="tj-line tj-prepare"
							data-testid="prepare"
							onclick={() => (sessionOpen = true)}
						>
							<span class="tj-lead"><Icon name="tune" size={20} />Voir et ajuster la séance</span>
							<Icon name="forward" size={20} />
						</button>
						<!-- Séance libre stays one tap away, not only behind the sheet (SEANCE-LIBRE.md §3) -->
						<button
							type="button"
							class="tj-line tj-prepare"
							data-testid="free-session-today"
							onclick={() => void goFree(false)}
						>
							<span class="tj-lead"><Icon name="dumbbell" size={20} />Séance libre</span>
							<Icon name="forward" size={20} />
						</button>
					</div>
				{/if}
			</section>
		{/if}

		{#if optIn && view.state.kind !== 'interrupted'}
			<NotifyNudge
				ondone={() => {
					dismissOptIn();
					optInClosed = true;
				}}
			/>
		{:else if backupDue && view.state.kind !== 'interrupted'}
			<BackupNudge
				onpostpone={() => {
					postpone(store.now);
					postponedAt = store.now;
				}}
			/>
		{/if}

		<div class="gap"></div>
	</main>

	<SessionSheet bind:open={sessionOpen} {store} />
	<PlanPreviewSheet
		bind:open={previewOpen}
		kicker="Prochaine séance"
		title={view.plan.name}
		minutes={view.plan.estimatedMin}
		rows={view.rows}
		actionLabel="M’entraîner maintenant"
		onaction={() => {
			previewOpen = false;
			store.trainAnyway = true;
		}}
	/>

	<Sheet bind:open={menuOpen} label="Menu">
		<nav class="menu" data-testid="menu">
			{#each MENU as m (m.href)}
				<a href={resolve(asRoute(m.href))} onclick={() => (menuOpen = false)}>
					<span class="m-lead"><Icon name={m.icon} size={22} />{m.label}</span>
					<Icon name="forward" size={20} />
				</a>
			{/each}
		</nav>
	</Sheet>
{/if}

<style>
	.scroll {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		padding: 0 var(--pad) var(--s-4);
	}
	.gap {
		flex: 1 0 var(--s-3);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--s-3);
		padding: var(--s-4) 0 var(--s-5);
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
		padding-bottom: var(--s-5);
	}
	.week b {
		height: 40px;
		display: grid;
		place-items: end center;
		padding-bottom: var(--s-1);
		border: 2px solid var(--outline);
		border-radius: var(--r-1);
		font: var(--t-label);
		color: var(--dust);
	}
	.week b.plan {
		border-style: dashed;
	}
	/* A short session: a mark under the letter, never a half-filled (= "not enough") cell. */
	.week b.short {
		position: relative;
		color: var(--bone);
	}
	.week b.short::before {
		content: '';
		position: absolute;
		top: var(--s-2);
		width: var(--s-2);
		height: var(--s-2);
		background: var(--bone);
		border-radius: var(--r-1);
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
		gap: var(--s-2);
		margin-bottom: var(--s-5);
		line-height: 1.5;
	}
	.recap-title,
	.tj-icon,
	.tj-lead,
	.tj-kicker,
	.m-lead {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
	}
	.tj-restico {
		color: var(--dust);
		margin-bottom: var(--s-2);
	}
	.recap-label {
		margin-top: var(--s-2);
		color: var(--dust);
	}
	.recap .coach {
		color: var(--coach);
	}
	.dust {
		color: var(--dust);
	}

	/* The card is the start button. */
	.tj-wrap {
		display: flex;
		flex-direction: column;
	}
	.tj-card {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--s-2);
		width: 100%;
		min-height: clamp(200px, 28dvh, 280px);
		padding: var(--s-5);
		border: 0;
		border-radius: 0;
		background-color: var(--action);
		color: var(--on-action);
		text-align: left;
		cursor: pointer;
		transition: transform var(--d-1) var(--e-out);
	}
	.tj-card:not(:disabled):active {
		transform: translateY(2px);
	}
	.tj-card:disabled {
		opacity: 0.7;
	}
	.tj-kicker {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
	}
	.tj-name {
		font: var(--t-h1);
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	h1.tj-name {
		margin: 0;
	}
	.tj-meta {
		font: var(--t-body);
	}
	.tj-go {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin-top: auto;
		padding-top: var(--s-4);
		font: var(--t-h2);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.tj-rest {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		padding: var(--s-5);
		border: 2px solid var(--line);
		border-radius: 0;
	}
	.tj-rest .tj-meta {
		margin: 0;
	}
	.tj-zone {
		display: flex;
		flex-direction: column;
		background: var(--slab);
	}
	/* one group attached to the card: one thin rule between rows, owned by the second */
	.tj-zone > :global(.tj-prepare),
	.tj-zone > :global(.tj-form + .tj-prepare) {
		border-top: 1px solid var(--line);
	}
	.tj-zone > :global(.tj-prepare:first-child) {
		border-top: 0;
	}
	.tj-free {
		padding: 0 var(--s-4) var(--s-2);
	}
	.tj-line {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--s-3);
		min-height: var(--hit-session);
		margin: 0;
		padding: 0 var(--s-4);
		font: var(--t-body);
		color: var(--bone);
		text-align: left;
		text-decoration: none;
		background-color: transparent;
		border-radius: 0;
	}
	.tj-adjust {
		justify-content: flex-start;
		align-items: flex-start;
		padding-block: var(--s-3);
		color: var(--coach);
		font: var(--t-small);
	}
	.tj-change {
		font-weight: 600;
		justify-content: flex-start;
		flex-wrap: wrap;
		gap: var(--s-2);
		padding-block: var(--s-3);
	}
	.tj-chev {
		display: grid;
		color: var(--dust);
		transition: transform var(--d-2) var(--e-out);
	}
	.tj-chev.open {
		transform: rotate(90deg);
	}
	.tj-formhead {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--s-3);
	}
	.tj-deload {
		display: flex;
		flex-direction: column;
	}
	.tj-actions {
		display: flex;
		gap: var(--s-2);
		padding: var(--s-2) var(--s-4) var(--s-3);
	}
	.tj-form {
		display: grid;
		gap: var(--s-3);
		padding: var(--s-4);
	}
	.forms {
		display: flex;
		gap: var(--s-2);
	}
	.forms :global(.chip) {
		flex: 1;
		height: var(--hit-min);
	}
	.menu {
		display: grid;
	}
	.menu a {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: var(--hit-session);
		font: var(--t-body);
		color: var(--bone);
		text-decoration: none;
	}
	.menu a + a {
		border-top: 1px solid var(--line);
	}
</style>
