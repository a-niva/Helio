<script lang="ts">
	import { Button, FitTitle, HoldToConfirm, PosedLayout, RestRing } from '$lib/ui';
	import HourglassFill from '$lib/ui/HourglassFill.svelte';
	import { VT_NAMES } from '$lib/ui/motion';
	import { STR, fmt } from '$lib/ui/strings.fr';
	import { formatPlanned, getSessionController } from '$lib/session';
	import NoticeLine from '../NoticeLine.svelte';
	import SessionHeader from '../SessionHeader.svelte';
	import VoiceBanner from './VoiceBanner.svelte';
	import VoiceFooter from './VoiceFooter.svelte';
	import { getHandsFree } from './live.svelte';
	import RhythmChart from '$lib/ui/chart/RhythmChart.svelte';
	import { useRhythm } from '../rhythm.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();
	const rhythm = useRhythm(true);
	const rv = $derived(rhythm.view);

	const cur = $derived(ctrl.current);
	// Free session, nothing chosen after the last exercise: « Ensuite » reads L-37
	const free = $derived(!cur && !!ctrl.session?.free);
	const last = $derived(ctrl.lastSet);
	// « Ensuite » names the exercise only when it is another one
	const changed = $derived(!!cur && !!last && cur.block.exerciseId !== last.exerciseId);
	const iso = $derived(last?.result.mode === 'isometric');
	const showCorrection = $derived(ctrl.canCorrect && !!last && !iso);
	const lastReps = $derived(last?.result.reps ?? 0);
	const atZero = $derived(ctrl.restRemainingS <= 0);
	const elapsed = $derived(ctrl.restTotalS > 0 ? 1 - ctrl.restRemainingS / ctrl.restTotalS : 0);
</script>

{#if cur || free}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="fill" data-testid="rest-posed" onpointerdown={() => hf.noteTap()}>
		<!-- the same rising background as S07: progress reads from the floor (vision v4 §5.3) -->
		<HourglassFill fraction={elapsed} />
		<div class="rule" class:on={atZero} data-testid="rest-rule" aria-hidden="true"></div>
		<HoldToConfirm
			exclude="button"
			disabledUntil={hf.lockedUntil}
			label="Démarrer la série"
			onconfirm={() => void ctrl.skipRest()}
		>
			<PosedLayout>
				{#snippet header()}
					<SessionHeader posed />
					<VoiceBanner />
				{/snippet}
				{#snippet context()}
					{#if cur}
						<div class="name" style:view-transition-name={VT_NAMES.exerciseTitle}>
							<FitTitle text={cur.name} lines={3} />
						</div>
						<span class="set" data-testid="posed-next-set">
							série {cur.open ? cur.number : cur.setIndex + 1}{#if !cur.open}<span class="dust">
									/{cur.setCount}
								</span>{/if}
						</span>
					{:else}
						<span class="name">{STR['L-34'].free}</span>
					{/if}
				{/snippet}
				{#snippet main()}
					<div style:view-transition-name={VT_NAMES.heroNumber}>
						<RestRing
							remaining={ctrl.restRemainingS}
							total={ctrl.restTotalS}
							note={ctrl.restNote}
							label={atZero ? STR.REST.labelOver : STR.REST.label}
							caption={atZero
								? ctrl.restRemainingS <= -300
									? STR.REST.captionLong
									: STR.REST.caption
								: undefined}
						/>
					</div>
					{#if rv}
						<section
							class="rhythm"
							aria-label={`${rv.label}. ${rv.sentence}`}
							data-testid="rhythm-block"
						>
							<div class="rh-head">
								<span class="rh-label">{rv.label}</span>
								{#if rv.figure}<span class="rh-fig" data-testid="rhythm-figure">
										{rv.figure}
									</span>{/if}
							</div>
							{#if rv.line}<p class="rhythm-s" data-testid="rhythm-sentence">{rv.line}</p>{/if}
							<div class="rh-slot">
								<div class="rh-chart">
									<RhythmChart
										variant="posed"
										points={rv.points}
										baseline={rv.baseline}
										usual={rv.usual}
										label={`Espacement de chaque rep. ${rv.sentence}`}
									/>
								</div>
							</div>
						</section>
					{/if}
					<div class="data next" data-testid="rest-next">
						Ensuite · {#if changed}{cur?.name} ·
						{/if}<b>
							{cur ? formatPlanned(ctrl.upcoming ?? cur.planned, ctrl.equipment) : STR['L-37']}
						</b>
					</div>
					{#if showCorrection && hf.listening}
						<p class="dust correction" data-testid="correction-hint">
							{fmt(STR['L-09'], { reps: lastReps })}
						</p>
					{/if}
				{/snippet}
				{#snippet footer()}
					<div class="rp-foot">
						<VoiceFooter hint={STR.REST.hint} touch={STR.REST.hintTouch} />
						<Button variant="ghost" testid="hand-mode" onclick={() => hf.takeInHand()}>
							Régler
						</Button>
					</div>
				{/snippet}
			</PosedLayout>
		</HoldToConfirm>
		<NoticeLine posed persist />
	</div>
{/if}

<style>
	.rp-foot {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.rp-foot > :global(.vf) {
		flex: 1;
		min-width: 0;
	}
	.rp-foot > :global(.btn) {
		flex: none;
		width: auto;
		padding-inline: var(--s-4);
	}
	.fill {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		background: var(--posed);
	}
	/* The layout lets the hourglass show through; it paints after it in DOM order. */
	.fill > :global(.hold),
	.fill > :global(.nl) {
		position: relative;
	}
	.rule {
		position: relative;
		flex: none;
		height: 2px;
	}
	.rule.on {
		background: var(--bone);
	}
	.fill :global(.posedl) {
		background: transparent;
	}
	.fill > :global(.hold) {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	/* The chart takes what is left between the timer and « Ensuite »; it never pushes them. */
	.fill :global(.main) {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	.fill :global(.main > *) {
		flex: none;
		max-width: 100%;
	}
	.fill :global(.main > div:first-child) {
		align-self: stretch;
	}
	.fill .rhythm {
		align-self: stretch;
		flex: 0 1 380px;
		min-height: min-content;
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		margin-top: var(--s-5);
		text-align: left;
	}
	.rh-slot {
		flex: 1 1 0;
		min-height: 0;
		overflow: hidden;
		container-type: size;
	}
	.rh-chart {
		height: 100%;
		display: flex;
	}
	/* Under this height the line cannot be read from 1.5 m: the sentence above says it. */
	@container (max-height: 163px) {
		.rh-chart {
			visibility: hidden;
		}
	}
	.rh-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--s-3);
	}
	.rh-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.rh-fig {
		font: var(--t-ctx);
		white-space: nowrap;
	}
	.rhythm-s {
		font-family: var(--f-txt);
		font-weight: 600;
		font-size: 20px;
		line-height: 1.25;
		color: var(--dust);
	}
	.name {
		min-width: 0;
	}
	.set {
		flex: none;
		white-space: nowrap;
	}
	.dust {
		color: var(--dust);
	}
	.data {
		font: var(--t-data);
	}
	.next {
		margin-top: var(--s-5);
		padding-top: var(--s-3);
		border-top: 1px solid var(--line);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
	}
	/* a sentence (L-09): Archivo */
	.correction {
		font: var(--t-body);
		margin-top: var(--s-2);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
</style>
