<script lang="ts">
	import { Button, CoachBadge, GhostDigits, Icon, RirPills, Sheet } from '$lib/ui';
	import HourglassFill from '$lib/ui/HourglassFill.svelte';
	import { VT_NAMES } from '$lib/ui/motion';
	import { formatDuration } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import type { SetResultExt } from '$lib/domain/ext-l6';
	import { formatPlanned, getSessionController, loadingAdvice } from '$lib/session';
	import type { PickRow } from '$lib/coach-view';
	import ExercisePicker from './ExercisePicker.svelte';
	import LoadingPanel from './LoadingPanel.svelte';
	import SessionHeader from './SessionHeader.svelte';
	import TransitionScreen from './TransitionScreen.svelte';
	import RestPosed from './posee/RestPosed.svelte';
	import { getHandsFree } from './posee/live.svelte';
	import { nextChange } from './seance-view';
	import RhythmChart from '$lib/ui/chart/RhythmChart.svelte';
	import { useRhythm } from './rhythm.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();
	const rhythm = useRhythm(false);
	const rv = $derived(ctrl.inTransition ? null : rhythm.view);

	const cur = $derived(ctrl.current);
	// Free session, rest after the last exercise: nothing is chosen yet (S23 variant)
	const freePending = $derived(!cur && !!ctrl.session?.free);
	let pickOpen = $state(false);

	function pickNext(row: PickRow) {
		pickOpen = false;
		void ctrl.addExercise(row);
	}
	const last = $derived(ctrl.lastSet);
	const equipment = $derived(ctrl.equipment);
	const iso = $derived(last?.result.mode === 'isometric');
	const twoSides = $derived(!!(last?.result as SetResultExt | undefined)?.sides);
	const canFix = $derived(ctrl.canCorrect && !!last && !twoSides);
	const lastPlanned = $derived(
		ctrl.session?.blocks.find((b) => b.block.blockId === last?.blockId)?.block.sets[
			last?.setIndex ?? 0
		]
	);
	const showRir = $derived.by(() => {
		const ask = ctrl.settings.coach.askRir;
		if (ask === 'never' || !lastPlanned) return false;
		if (ask === 'always') return true;
		return lastPlanned.mode === 'load_reps' && lastPlanned.load.kind !== 'none';
	});
	const advice = $derived(
		cur ? loadingAdvice(equipment, cur.exercise, last?.result.load ?? null, cur.planned.load) : null
	);

	// Timer and hourglass (vision v4 §5.3)
	const remaining = $derived(ctrl.restRemainingS);
	const total = $derived(ctrl.restTotalS);
	const over = $derived(remaining < 0);
	const atZero = $derived(remaining <= 0);
	const longPause = $derived(remaining <= -300);
	const ending = $derived(remaining >= 0 && remaining <= 10);
	const time = $derived(over ? `+${formatDuration(-remaining)}` : formatDuration(remaining));
	const elapsed = $derived(total > 0 ? 1 - remaining / total : 0);
	const sub = $derived(
		atZero
			? longPause
				? STR.REST.captionLong
				: STR.REST.caption
			: ctrl.restNote
				? `repos ${ctrl.restNote} ${formatDuration(total)}`
				: `sur ${formatDuration(total)}`
	);
	// Same cqi cap as the posed timer (RestRing): the ghost cells of the string fit 96 % of the width.
	const fit = $derived(
		Math.floor(96 / [...time].reduce((w, c) => w + (c === ':' ? 0.24 : c === '+' ? 0.52 : 0.48), 0))
	);
	// Coach pill only for an in-session correction of the next set (planned vs adjusted)
	const change = $derived(
		cur && !ctrl.inTransition
			? nextChange(cur.block.sets[cur.setIndex], cur.planned, equipment)
			: null
	);

	function fix(delta: number) {
		if (!last) return;
		void (iso
			? ctrl.correct({ holdS: Math.max(0, (last.result.holdS ?? 0) + delta) })
			: ctrl.correct({ reps: Math.max(0, (last.result.reps ?? 0) + delta) }));
	}
</script>

{#if (cur || freePending) && hf.posed}
	<RestPosed />
{:else if cur || freePending}
	<div class="rs" class:rs-transition={ctrl.inTransition} class:rs-chart={!!rv}>
		<HourglassFill fraction={elapsed} />
		<SessionHeader />
		<div class="rs-rule" class:rs-rule-on={atZero} data-testid="rest-rule" aria-hidden="true"></div>
		<div class="scroll rs-body" data-testid={ctrl.inTransition ? 'transition-screen' : 'rest-hand'}>
			<!-- 1. Correction of the set just logged -->
			{#if canFix && last}
				<div class="rs-fix" data-testid="rest-fix">
					<span class="rs-grow">
						Série {last.setIndex + 1} ·
						<b data-testid="rest-fix-value">
							{iso ? `${last.result.holdS ?? 0}\u00a0s` : `${last.result.reps ?? 0}\u00a0reps`}
						</b>
					</span>
					<button
						type="button"
						class="rs-sq"
						data-testid="rest-fix-minus"
						aria-label={iso ? 'Moins une seconde' : 'Moins une répétition'}
						onclick={() => fix(-1)}
					>
						<Icon name="minus" />
					</button>
					<button
						type="button"
						class="rs-sq"
						data-testid="rest-fix-plus"
						aria-label={iso ? 'Plus une seconde' : 'Plus une répétition'}
						onclick={() => fix(1)}
					>
						<Icon name="plus" />
					</button>
				</div>
			{:else}
				<div class="rs-fix" aria-hidden="true"></div>
			{/if}

			<!-- 2. Giant timer on its ghost segments, in the top third -->
			<div class="rs-clock">
				<span class="label rs-label" data-testid="rest-label">
					{atZero ? STR.REST.labelOver : STR.REST.label}
				</span>
				<div
					class="rs-timer"
					class:rs-ok={ending}
					class:rs-over={over}
					style:view-transition-name={VT_NAMES.heroNumber}
					style:--rs-fit={`${fit}cqi`}
					role="timer"
					aria-label={over
						? `Repos : ${time} après le temps prévu de ${formatDuration(total)}`
						: `Repos : ${time} restant sur ${formatDuration(total)}`}
					data-testid="rest-timer"
					data-ending={ending}
				>
					{#key remaining}<span
							class="rs-digits"
							class:rs-pulse={ending && remaining > 0}
							class:rs-zero={remaining === 0}
						>
							<GhostDigits text={time} />
						</span>{/key}
				</div>
				<p class="rs-sub" data-testid="rest-sub">{sub}</p>
			</div>

			<!-- 2b. Rhythm of the set just counted by voice (L9, spec 07): 120 px timer above it -->
			{#if rv}
				<section
					class="rs-rhythm"
					aria-label={`${rv.label}. ${rv.sentence}`}
					data-testid="rhythm-block"
				>
					<div class="rs-rh-head">
						<span class="label">{rv.label}</span>
						{#if rv.figure}<span class="rs-rh-fig" data-testid="rhythm-figure">
								{rv.figure}
							</span>{/if}
					</div>
					{#if rv.line}<p class="rs-rh-line" data-testid="rhythm-sentence">{rv.line}</p>{/if}
					<RhythmChart
						points={rv.points}
						baseline={rv.baseline}
						usual={rv.usual}
						label={`Espacement de chaque rep. ${rv.sentence}`}
						haptics={ctrl.settings.feedback.haptics}
					/>
				</section>
			{/if}

			<!-- 3. Next: a full-width line between two rules (enlarged for a new exercise, S23) -->
			{#if freePending}
				<div class="rs-next rs-pending" data-testid="rest-next-free">
					<span class="label">Ensuite</span>
					<p class="rs-pend-title" data-testid="rest-next-free-text">{STR['L-37']}</p>
					<Button variant="ghost" testid="rest-choose" onclick={() => (pickOpen = true)}>
						<Icon name="add" />Choisir
					</Button>
				</div>
			{:else if ctrl.inTransition}
				<TransitionScreen />
			{:else if cur}
				<div class="rs-next" data-testid="rest-next">
					<span class="label">Ensuite · série {cur.setIndex + 1}/{cur.setCount}</span>
					<span class="rs-next-row">
						<span class="rs-val">
							{formatPlanned(cur.planned, equipment)}{#if cur.exercise?.unilateral}<span
									class="rs-side"
								>
									par côté
								</span>{/if}
						</span>
						{#if change}<CoachBadge text={change} />{/if}
					</span>
				</div>
			{/if}

			<!-- 4. Reserve -->
			{#if showRir}
				<p class="rs-q">{STR['L-11']} <span class="rs-opt">· facultatif</span></p>
				<div class="rs-rir">
					<RirPills
						value={last?.result.rir ?? null}
						suggested={lastPlanned?.rirTarget ?? null}
						onchange={(v) => void ctrl.setLastRir(v)}
					/>
				</div>
			{/if}

			<!-- 5. Load: only when it changes (S23 shows it in its own zone) -->
			{#if cur && advice && !advice.same && !ctrl.inTransition}
				<div class="rs-load">
					<span class="label">Charge · série {cur.setIndex + 1}</span>
					<LoadingPanel
						{equipment}
						exercise={cur.exercise}
						from={last?.result.load ?? null}
						to={cur.planned.load}
					/>
				</div>
			{/if}
		</div>

		<!-- 6. The band of the undo banner (fixed at --toast-bottom): reserved, never covered content -->
		<div class="rs-slot" class:on={!!ctrl.notice} aria-hidden="true"></div>

		<!-- 7. Dock: one action, outlined, yellow once the planned time is reached -->
		<div class="dock rs-dock">
			<Button
				variant={atZero ? 'primary' : 'ghost'}
				testid="rest-skip"
				onclick={() => void ctrl.startFromRest()}
			>
				{atZero ? STR.REST.startNow : STR.REST.startEarly}
			</Button>
		</div>
	</div>
	<Sheet bind:open={pickOpen} detent="full" column label={STR['L-33']}>
		<div class="rs-pick">
			<ExercisePicker mode="next" onpick={pickNext} />
		</div>
	</Sheet>
{/if}

<style>
	/* The hourglass paints first; header, body and dock are positioned so they stay above it. */
	.rs {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.rs > :global(:not(.hgf)) {
		position: relative;
	}
	.rs-body {
		display: flex;
		flex-direction: column;
		container-type: inline-size;
	}
	.rs-fix {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		min-height: var(--hit-session);
		margin-top: var(--s-2);
		font: var(--t-small);
	}
	.rs-grow {
		flex: 1;
	}
	.rs-sq {
		width: var(--hit-session);
		height: var(--hit-session);
		display: grid;
		place-items: center;
		border: var(--b-2) solid var(--line);
		border-radius: var(--r-1);
	}
	.rs-sq:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.rs-clock {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: var(--s-4) 0 var(--s-5);
	}
	.rs-timer {
		font: var(--t-timer);
		font-size: min(150px, var(--rs-fit, 40cqi));
		font-variant-numeric: tabular-nums;
	}
	.rs-timer.rs-ok {
		color: var(--ok);
	}
	/* Past zero: digits stay bone, only the « + » is dust */
	.rs-over :global(.gd-live .gd-c[data-g='+'] > span) {
		color: var(--dust);
	}
	.rs-label {
		margin-bottom: var(--s-1);
	}
	/* the planned time is reached: a 2 px rule under the header, nothing animated */
	.rs-rule {
		flex: none;
		height: 2px;
	}
	.rs-rule-on {
		background: var(--bone);
	}
	.rs-zero {
		animation: rs-zero var(--d-4) var(--e-out);
	}
	@keyframes rs-zero {
		40% {
			transform: scale(1.06);
		}
	}
	.rs-digits {
		display: inline-block;
	}
	/* Last 10 s: one soft pop per second (m-count-pop toned down to 1.06) */
	.rs-pulse {
		animation: rs-tick var(--d-4) var(--e-out);
	}
	@keyframes rs-tick {
		40% {
			transform: scale(1.06);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rs-pulse,
		.rs-zero {
			animation: none;
		}
	}
	.rs-sub {
		margin-top: var(--s-2);
		font: var(--t-small);
		color: var(--dust);
	}
	/* The chart compresses the clock like S23: 120 px timer, tighter spacing */
	.rs-chart .rs-clock {
		padding: var(--s-1) 0 var(--s-5);
	}
	.rs-chart .rs-timer {
		font-size: min(120px, var(--rs-fit, 40cqi));
	}
	.rs-chart .rs-sub {
		margin-top: var(--s-1);
	}
	.rs-chart .rs-q {
		margin-top: var(--s-3);
	}
	/* Groups are 24 px apart, 8 px inside; the plot takes the height that is left */
	.rs-rhythm {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		margin-bottom: var(--s-5);
	}
	.rs-rh-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--s-3);
	}
	.rs-rh-fig {
		font: var(--t-h2);
		white-space: nowrap;
	}
	.rs-rh-line {
		font: var(--t-small);
		color: var(--dust);
	}
	.rs-next {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
		padding: var(--s-3) 0 0;
		border-top: var(--b-1) solid var(--line);
	}
	.rs-pending {
		gap: var(--s-2);
	}
	.rs-pend-title {
		margin: 0 0 var(--s-2);
		font: var(--t-h1);
		text-transform: uppercase;
	}
	.rs-pick {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.rs-next-row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--s-2) var(--s-3);
	}
	.rs-val {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
	}
	.rs-side {
		font: var(--t-small);
		color: var(--dust);
	}
	.rs-q {
		margin-top: var(--s-5);
		font: var(--t-small);
		color: var(--dust);
	}
	.rs-opt {
		color: var(--dust);
	}
	.rs-rir {
		margin-top: var(--s-2);
	}
	.rs-load {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		margin-top: var(--s-5);
		padding-top: var(--s-3);
		border-top: var(--b-1) solid var(--line);
	}
	/* toast top (--toast-bottom + its 56 px) minus the dock (s-3 + 56 px + s-5) */
	.rs-slot {
		flex: none;
		height: 0;
		transition: height var(--d-3) var(--e-out);
	}
	.rs-slot.on {
		height: calc(var(--toast-bottom) - var(--s-3) - var(--s-5));
	}
	@media (prefers-reduced-motion: reduce) {
		.rs-slot {
			transition: none;
		}
	}
	/* S23 compresses to fit 360 × 780: a 120 px timer and tighter spacing (S07 keeps 150 px) */
	.rs-transition .rs-clock {
		padding: var(--s-1) 0 var(--s-3);
	}
	.rs-transition .rs-timer {
		font-size: min(120px, var(--rs-fit, 40cqi));
	}
	.rs-transition .rs-sub {
		margin-top: var(--s-1);
	}
	.rs-transition .rs-q {
		margin-top: var(--s-3);
	}
</style>
