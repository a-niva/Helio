<script lang="ts">
	import { HoldToConfirm, PosedLayout, RestRing } from '$lib/ui';
	import HourglassFill from '$lib/ui/HourglassFill.svelte';
	import { VT_NAMES } from '$lib/ui/motion';
	import { STR, fmt } from '$lib/ui/strings.fr';
	import { formatPlanned, getSessionController } from '$lib/session';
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
	const last = $derived(ctrl.lastSet);
	const iso = $derived(last?.result.mode === 'isometric');
	const showCorrection = $derived(ctrl.canCorrect && !!last && !iso);
	const lastReps = $derived(last?.result.reps ?? 0);
	const atZero = $derived(ctrl.restRemainingS <= 0);
	const elapsed = $derived(ctrl.restTotalS > 0 ? 1 - ctrl.restRemainingS / ctrl.restTotalS : 0);
</script>

{#if cur}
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
					<span class="name" style:view-transition-name={VT_NAMES.exerciseTitle}>
						{cur.name}
					</span>
					<span class="set" data-testid="posed-next-set">
						série {cur.setIndex + 1}<span class="dust">/{cur.setCount}</span>
					</span>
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
							<p class="rhythm-s" data-testid="rhythm-sentence">{rv.sentence}</p>
							<RhythmChart
								variant="posed"
								points={rv.points}
								baseline={rv.baseline}
								usual={rv.usual}
								label={`Espacement de chaque rep. ${rv.sentence}`}
							/>
						</section>
					{/if}
					<div class="data next" data-testid="rest-next">
						Ensuite · <b>{formatPlanned(cur.planned, ctrl.equipment)}</b>
					</div>
					{#if showCorrection}
						<p class="dust correction" data-testid="correction-hint">
							{fmt(STR['L-09'], { reps: lastReps })}
						</p>
					{/if}
				{/snippet}
				{#snippet footer()}
					<VoiceFooter hint={STR['L-10b']} />
				{/snippet}
			</PosedLayout>
		</HoldToConfirm>
	</div>
{/if}

<style>
	.fill {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		background: var(--posed);
	}
	/* The layout lets the hourglass show through; it paints after it in DOM order. */
	.fill > :global(.hold) {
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
	.rhythm {
		align-self: stretch;
		margin-top: var(--s-3);
		text-align: left;
	}
	/* a sentence: Archivo 600 22 px, two lines at most */
	.rhythm-s {
		font-family: var(--f-txt);
		font-weight: 600;
		font-size: 22px;
		line-height: 1.25;
		margin-bottom: var(--s-2);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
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
		margin-top: var(--s-3);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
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
