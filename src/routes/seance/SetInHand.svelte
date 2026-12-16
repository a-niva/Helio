<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, CoachValue, Icon, Sheet, Stepper, WhySheet } from '$lib/ui';
	import { formatNumber } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { EXERCISES, achievableLoads, loadValueKg } from '$lib/catalog';
	import { liveSuggestion } from '$lib/coach-view/lookup';
	import type { Load } from '$lib/domain';
	import { getSessionController, lastTimeLine, loadingAdvice, tempoCue } from '$lib/session';
	import LoadingPanel from './LoadingPanel.svelte';
	import LoadStepper from './LoadStepper.svelte';
	import SessionHeader from './SessionHeader.svelte';
	import SideSwitch from './SideSwitch.svelte';
	import { getHandsFree } from './posee/live.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	let loadingOpen = $state(false);
	let moreOpen = $state(false);
	let whyOpen = $state(false);

	const cur = $derived(ctrl.current);
	const suggestion = $derived(
		whyOpen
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
			? "C'est ce que tu as fait la dernière fois."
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
				? 'total'
				: ''
	);
	const repsSource = $derived(
		planned?.source === 'coach' && draft.reps === planned.plannedReps ? 'coach' : 'user'
	);
	const loadFromCoach = $derived(planned?.source === 'coach' && draft.load === planned.load);
	const range = $derived.by(() => {
		if (!planned) return '';
		if (planned.repsMin !== null && planned.repsMax !== null)
			return planned.repsMin === planned.repsMax
				? `${planned.repsMin}`
				: `${planned.repsMin}–${planned.repsMax}`;
		return `${planned.plannedReps ?? '?'}`;
	});
	const cue = $derived(planned ? tempoCue(planned.tempo) : null);
	const last = $derived(lastTimeLine(ctrl.previous, cur?.setIndex ?? 0, equipment));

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
	<div class="scroll" data-testid="set-hand">
		<h1 class="title name">{cur.name}</h1>
		<div class="data dust meta">
			Série {cur.setIndex + 1}/{cur.setCount} · {range}&nbsp;reps
			{#if planned.rirTarget !== null}
				·
				<CoachValue onwhy={() => (whyOpen = true)}>
					{planned.rirTarget}
				</CoachValue>&nbsp;en&nbsp;réserve
			{/if}
		</div>
		{#if cue}
			<div class="cue" data-testid="cue">
				<span class="label coach">{cue}</span>
				{#if planned.tempo.eccentricS > 0}
					<span class="bar" aria-hidden="true">
						<i style:animation-duration="{planned.tempo.eccentricS}s"></i>
					</span>
				{/if}
			</div>
		{/if}

		{#if ctrl.unilateral}
			<div class="ctx" data-testid="side-label">{sideLabel}</div>
			{#if ctrl.leftDone && !ctrl.sideSwitching}
				<div class="data dust">
					Gauche : {ctrl.leftDone.reps ?? formatNumber(ctrl.leftDone.holdS ?? 0)}
				</div>
			{/if}
		{/if}

		{#if ctrl.sideSwitching}
			<SideSwitch />
		{:else}
			{#if hasLoad}
				<div class="label lbl">Charge{loadTag ? ` · ${loadTag}` : ''}</div>
				<div class="val">
					<LoadStepper
						exercise={cur.exercise}
						{equipment}
						load={draft.load}
						coach={loadFromCoach}
						onchange={(load) => ctrl.setDraft({ load })}
						haptic={() => ctrl.pulse('stepper')}
						onwhy={() => (whyOpen = true)}
					/>
				</div>
			{/if}

			{#if planned.mode !== 'isometric'}
				<div class="label lbl">Répétitions</div>
				<div class="val counter" data-testid="counter">
					<Stepper
						label="Répétitions"
						bind:value={() => draft.reps ?? 0, (v) => ctrl.setDraft({ reps: v })}
						source={repsSource}
						min={0}
						max={99}
						decLabel="Moins une répétition"
						incLabel="Plus une répétition"
						haptic={() => ctrl.pulse('stepper')}
						onwhy={() => (whyOpen = true)}
					/>
				</div>
			{/if}

			{#if last}
				<div class="last dust" data-testid="last-time">{last}</div>
			{/if}
		{/if}
	</div>

	<div class="dock">
		<div class="dock-row">
			{#if showLoading}
				<Button variant="ghost" testid="loading-open" onclick={() => (loadingOpen = true)}>
					Régler{#if badge}<span class="badge">{badge}</span>{/if}
				</Button>
			{/if}
			<Button
				variant="ghost"
				testid="more"
				label="Plus d'actions"
				onclick={() => (moreOpen = true)}
			>
				<Icon name="more" />
			</Button>
		</div>
		{#if ctrl.sideSwitching}
			<Button size="xl" testid="side-go" onclick={() => ctrl.skipSideSwitch()}>
				{STR['L-20'].right}
			</Button>
		{:else}
			<Button size="xl" testid="set-done" onclick={() => void ctrl.validate()}>
				Série faite
				<Icon name="check" size={30} />
			</Button>
		{/if}
	</div>

	<Sheet bind:open={loadingOpen} label="Régler la charge" title="Régler la charge">
		<LoadingPanel
			{equipment}
			exercise={cur.exercise}
			from={ctrl.lastSet?.result.load ?? null}
			to={draft.load}
		/>
	</Sheet>

	<Sheet bind:open={moreOpen} label="Plus d'actions">
		<div class="menu">
			<Button variant="ghost" testid="posed-mode" onclick={posedMode}>Mode posé</Button>
			<Button variant="ghost" testid="replace" onclick={replace}>Remplacer</Button>
			<Button variant="ghost" testid="skip-exercise" onclick={skip}>Passer l'exercice</Button>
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
	.name {
		margin-top: var(--s-3);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		view-transition-name: exercise-title;
	}
	.meta {
		margin-top: var(--s-2);
	}
	.cue {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		margin-top: var(--s-2);
	}
	.bar {
		flex: 1;
		height: var(--s-2);
		background: var(--timer-track);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--coach);
		transform-origin: left;
		animation: drain linear infinite;
	}
	@keyframes drain {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar i {
			animation: none;
		}
	}
	.ctx {
		font: var(--t-ctx);
		text-transform: uppercase;
		margin-top: var(--s-4);
	}
	.lbl {
		margin-top: var(--s-5);
	}
	.val {
		margin-top: var(--s-2);
	}
	.counter {
		view-transition-name: counter;
	}
	.last {
		font: var(--t-small);
		text-align: center;
		margin-top: var(--s-3);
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
	.badge {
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
