<script lang="ts">
	import OpenActions from './OpenActions.svelte';
	import { setLabel } from '$lib/session/format';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, CoachBadge, FitTitle, Icon, Sheet, Stepper, WhySheet } from '$lib/ui';
	import { formatNumber } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { EXERCISES, achievableLoads, loadValueKg } from '$lib/catalog';
	import { liveSuggestion } from '$lib/coach-view/lookup';
	import type { Load } from '$lib/domain';
	import { getSessionController, loadingAdvice, tempoCue } from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';
	import LoadStepper from './LoadStepper.svelte';
	import LoadBuilderSheet from '$lib/loading-bar/LoadBuilderSheet.svelte';
	import NoticeLine from './NoticeLine.svelte';
	import SessionHeader from './SessionHeader.svelte';
	import SideSwitch from './SideSwitch.svelte';
	import { VT_NAMES } from '$lib/ui/motion';
	import { getHandsFree } from './posee/live.svelte';
	import { coachDelta, lastTimeShort } from './seance-view';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	let loadingOpen = $state(false);
	let moreOpen = $state(false);
	let whyOpen = $state(false);
	let barOpen = $state(false);
	// numbers said over a sheet are not reps
	$effect(() => {
		if (loadingOpen || moreOpen || whyOpen || barOpen) return hf.mute();
	});

	const cur = $derived(ctrl.current);
	// The coach's suggestion behind the planned values (its « avant » feeds the pill, vision §5.4).
	const suggestion = $derived(
		cur?.planned.source === 'coach' && cur.planned.suggestionId
			? liveSuggestion(
					{
						now: Date.now(),
						events: ctrl.events,
						catalog: EXERCISES,
						equipment: ctrl.equipment,
						settings: ctrl.settings
					},
					cur?.planned.suggestionId ?? null,
					ctrl.session?.sessionId ?? null,
					ctrl.lastSet?.eventId ?? null
				)
			: null
	);
	const whyFallback = $derived(
		cur?.planned.source === 'last_time'
			? 'C’est ce que tu as fait la dernière fois.'
			: 'Valeur choisie par toi.'
	);

	function applyResolved(outcome: string, value: unknown) {
		if (outcome === 'accepted' || !suggestion) return;
		if (suggestion.field === 'load') ctrl.setDraft({ load: value as Load });
		else if (suggestion.field === 'reps' && typeof value === 'number')
			ctrl.setDraft({ reps: value });
		else if (suggestion.field === 'hold' && typeof value === 'number')
			ctrl.setDraft({ holdS: value });
	}
	const planned = $derived(cur?.planned);
	const equipment = $derived(ctrl.equipment);
	const draft = $derived(ctrl.draft);
	const hasLoad = $derived(
		!!cur?.exercise &&
			draft.load.kind !== 'band' &&
			achievableLoads(equipment, cur.exercise).length > 1
	);
	const loadTag = $derived(
		draft.load.kind === 'implement'
			? draft.load.count === 2
				? 'par haltère'
				: '1 haltère'
			: draft.load.kind === 'barbell'
				? 'barre comprise'
				: ''
	);
	const repsSource = $derived(
		planned?.source === 'coach' && draft.reps === planned.plannedReps ? 'coach' : 'user'
	);
	// By value: the draft is a $state proxy, never identical to the planned object.
	const loadFromCoach = $derived(
		planned?.source === 'coach' && JSON.stringify(draft.load) === JSON.stringify(planned.load)
	);
	const range = $derived.by(() => {
		if (!planned) return '';
		if (planned.repsMin !== null && planned.repsMax !== null)
			return planned.repsMin === planned.repsMax
				? `${planned.repsMin}`
				: `${planned.repsMin}–${planned.repsMax}`;
		return `${planned.plannedReps ?? '?'}`;
	});
	const cue = $derived(planned ? tempoCue(planned.tempo) : null);
	const last = $derived(lastTimeShort(ctrl.previous, cur?.setIndex ?? 0, equipment, ctrl.nowMs));
	// Coach pill: only while the field still holds the coach's value and it differs from « avant ».
	const delta = $derived(coachDelta(suggestion, equipment));
	const loadPill = $derived(delta && suggestion?.field === 'load' && loadFromCoach ? delta : null);
	const repsPill = $derived(
		delta && suggestion?.field === 'reps' && repsSource === 'coach' ? delta : null
	);
	// Without a pill, the ◆ keeps « Pourquoi ? » one tap away for a coach value (13-3).
	const showWhy = $derived(
		!loadPill && !repsPill && (planned?.source === 'coach' || (planned?.rirTarget ?? null) !== null)
	);

	const advice = $derived(
		cur
			? loadingAdvice(equipment, cur.exercise, ctrl.lastSet?.result.load ?? null, draft.load)
			: null
	);
	const showLoading = $derived(!!advice && !advice.same);
	const badge = $derived.by(() => {
		const prev = ctrl.lastSet?.result.load;
		if (!prev || !showLoading || prev.kind !== draft.load.kind) return '';
		const d = loadValueKg(equipment, draft.load) - loadValueKg(equipment, prev);
		if (!d) return '';
		return `${d > 0 ? '+' : '−'}${formatNumber(Math.abs(d))}\u00a0kg`;
	});
	const sideLabel = $derived(ctrl.side === 'left' ? STR['L-20'].left : STR['L-20'].right);

	function replace() {
		moreOpen = false;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- route owned by L10
		void goto(`${resolve('/seance')}/remplacer`);
	}

	function posedMode() {
		moreOpen = false;
		hf.forcePosed();
	}

	function skip() {
		moreOpen = false;
		void ctrl.skipExercise();
	}
</script>

{#if cur && planned}
	<SessionHeader />
	{#if ctrl.sideSwitching}
		<!-- full-screen countdown between the two sides (vision v4, lot V1 item 7) -->
		<div class="scroll sih-switch" data-testid="set-hand">
			<SideSwitch />
		</div>
	{:else}
		<div class="scroll" data-testid="set-hand">
			<div class="sih-name" style:view-transition-name={VT_NAMES.exerciseTitle}>
				<FitTitle text={cur.name} level={1} testid="exercise-title" />
			</div>
			<p class="sih-meta">
				Série {setLabel(cur)} · {range}&nbsp;reps{#if planned.rirTarget !== null && !cur.open}
					&nbsp;· {planned.rirTarget}&nbsp;en&nbsp;réserve{/if}{#if showWhy}<button
						type="button"
						class="sih-why press-c"
						aria-label="Pourquoi ?"
						data-testid="coach-why"
						onclick={() => (whyOpen = true)}
					>
						<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
							<path d="M12 2l10 10-10 10L2 12z" />
						</svg>
					</button>{/if}
			</p>
			{#if cue}
				<div class="sih-cue" data-testid="cue">
					<span>{cue}</span>
					{#if planned.tempo.eccentricS > 0}
						<span class="sih-bar" aria-hidden="true">
							<i style:animation-duration="{planned.tempo.eccentricS}s"></i>
						</span>
					{/if}
				</div>
			{/if}

			<div class="sih-group">
				{#if ctrl.unilateral}
					<div class="sih-side" data-testid="side-label">{sideLabel}</div>
					{#if ctrl.leftDone}
						<div class="sih-small">
							Gauche&nbsp;: {ctrl.leftDone.reps ?? formatNumber(ctrl.leftDone.holdS ?? 0)}
						</div>
					{/if}
				{/if}

				{#if hasLoad}
					{#if loadTag || loadPill}
						<div class="sih-lbl">
							<span class="label">{loadTag}</span>
							{#if loadPill}<CoachBadge text={loadPill} onclick={() => (whyOpen = true)} />{/if}
						</div>
					{/if}
					<div class="sih-val">
						<LoadStepper
							exercise={cur.exercise}
							{equipment}
							fluid
							load={draft.load}
							onchange={(load) => ctrl.setDraft({ load })}
							haptic={() => ctrl.pulse('stepper')}
						/>
					</div>
					<LoadBuilderSheet
						load={draft.load}
						exercise={cur.exercise}
						{equipment}
						bind:open={barOpen}
						onload={(load) => ctrl.setDraft({ load })}
						onequipment={(e) => void ctrl.saveEquipment(e)}
					/>
				{/if}

				{#if planned.mode !== 'isometric'}
					{#if repsPill}
						<div class="sih-lbl">
							<span></span>
							<CoachBadge text={repsPill} onclick={() => (whyOpen = true)} />
						</div>
					{/if}
					<div
						class="sih-val sih-counter"
						data-testid="counter"
						style:view-transition-name={VT_NAMES.heroNumber}
					>
						<Stepper
							label="Répétitions"
							unit="reps"
							bind:value={() => draft.reps ?? 0, (v) => ctrl.setDraft({ reps: v })}
							fluid
							min={0}
							max={99}
							decLabel="Moins une répétition"
							incLabel="Plus une répétition"
							haptic={() => ctrl.pulse('stepper')}
						/>
					</div>
				{/if}
			</div>

			{#if last}
				<p class="sih-last" data-testid="last-time">{last}</p>
			{/if}
		</div>
	{/if}

	<div class="sih-notice">
		<NoticeLine />
	</div>

	<div class="dock">
		<div class="dock-row">
			{#if cur.open && !ctrl.sideSwitching}
				<OpenActions />
			{/if}
			{#if showLoading && !cur.open}
				<Button variant="ghost" testid="loading-open" onclick={() => (loadingOpen = true)}>
					Régler la charge{#if badge}<span class="sih-badge">{badge}</span>{/if}
				</Button>
			{/if}
			<Button
				variant="ghost"
				testid="more"
				label="Plus d’actions"
				onclick={() => (moreOpen = true)}
			>
				<Icon name="more" />
			</Button>
		</div>
		{#if ctrl.sideSwitching}
			<Button size="xl" testid="side-go" onclick={() => ctrl.skipSideSwitch()}>
				{STR['L-20'].right}
			</Button>
		{:else if hf.preparing}
			<Button size="xl" testid="set-start" onclick={() => ctrl.confirmSet()}>
				Commencer
				<Icon name="play" size={30} />
			</Button>
		{:else}
			<Button size="xl" testid="set-done" onclick={() => void ctrl.validate()}>
				Série faite
				<Icon name="check" size={30} />
			</Button>
		{/if}
	</div>

	<Sheet bind:open={loadingOpen} detent="half" label="Régler la charge" title="Régler la charge">
		<LoadingPanel
			{equipment}
			exercise={cur.exercise}
			from={ctrl.lastSet?.result.load ?? null}
			to={draft.load}
			large
		/>
	</Sheet>

	<Sheet bind:open={moreOpen} label="Plus d’actions">
		<div class="menu">
			{#if !hf.preparing}
				<Button variant="ghost" testid="posed-mode" onclick={posedMode}>Grand écran</Button>
			{/if}
			<Button variant="ghost" testid="replace" onclick={replace}>Remplacer</Button>
			<Button variant="ghost" testid="skip-exercise" onclick={skip}>Passer l’exercice</Button>
		</div>
	</Sheet>

	<WhySheet
		bind:open={whyOpen}
		{suggestion}
		exerciseId={cur.block.exerciseId}
		name={cur.name}
		{equipment}
		events={ctrl.events}
		fallback={whyFallback}
		inSession
		onresolve={applyResolved}
	/>
{/if}

<style>
	/* Head: the name keeps to two lines (FitTitle, R8) */
	.sih-name {
		margin-top: var(--s-3);
	}
	/* R1: head / flexible body / foot. The group of controls is centred in what is left */
	.sih-group {
		margin-block: auto;
		padding-block: var(--s-3);
	}
	.sih-meta {
		margin-top: var(--s-2);
		font: var(--t-small);
		color: var(--dust);
	}
	/* ◆ « Pourquoi ? »: 14 px glyph, --why-hit target overlapping the line instead of growing it */
	.sih-why {
		--hit: var(--why-hit, var(--hit-min));
		--over: calc((var(--hit) - var(--s-5)) / -2);
		display: inline-grid;
		place-items: center;
		vertical-align: middle;
		width: var(--hit);
		height: var(--hit);
		margin: var(--over) var(--over) var(--over) calc(var(--over) + var(--s-1));
		color: var(--coach);
	}
	.sih-why svg {
		fill: currentColor;
	}
	.sih-why:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.sih-cue {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		margin-top: var(--s-2);
		font: var(--t-small);
	}
	.sih-bar {
		flex: 1;
		height: var(--bar);
		background: var(--timer-track);
		overflow: hidden;
	}
	.sih-bar i {
		display: block;
		height: 100%;
		background: var(--timer);
		transform-origin: left;
		animation: sih-drain linear infinite;
	}
	@keyframes sih-drain {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.sih-bar i {
			animation: none;
		}
	}
	.sih-side {
		font: var(--t-ctx);
		text-transform: uppercase;
		margin-top: var(--s-4);
	}
	.sih-small {
		font: var(--t-small);
		color: var(--dust);
	}
	.sih-lbl {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		margin-top: var(--s-5);
	}
	.sih-val {
		margin-top: var(--s-2);
	}
	/* « Dernière fois » sits at the foot of the body, just above the dock, without rules (R4) */
	.sih-last {
		flex: none;
		padding: var(--s-2) 0;
		font: var(--t-small);
		color: var(--dust);
		text-align: center;
	}
	.scroll {
		display: flex;
		flex-direction: column;
	}
	.sih-notice {
		flex: none;
		padding-inline: var(--pad);
	}
	.dock-row > :global(.oa) {
		flex: 1;
		width: auto;
	}
	.dock-row {
		display: flex;
		gap: var(--s-2);
	}
	.dock-row > :global(*) {
		flex: 1;
	}
	.dock-row > :global(.btn:last-child) {
		flex: none;
		width: var(--stepper);
	}
	.sih-badge {
		font: var(--t-label);
		color: var(--coach);
		margin-left: var(--s-2);
	}
	.menu {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
</style>
