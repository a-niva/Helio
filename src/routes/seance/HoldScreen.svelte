<script lang="ts">
	import { formatLoad, setLabel } from '$lib/session/format';
	import { FitTitle, GhostDigits, HoldTimer, HoldToConfirm, Posture } from '$lib/ui';
	import { VT_NAMES } from '$lib/ui/motion';
	import { formatDuration } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';
	import SessionHeader from './SessionHeader.svelte';
	import VoiceBanner from './posee/VoiceBanner.svelte';
	import VoiceFooter from './posee/VoiceFooter.svelte';
	import { getHandsFree } from './posee/live.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const cur = $derived(ctrl.current);
	const target = $derived(cur?.planned.holdS ?? 0);
	const loaded = $derived(!!cur && cur.planned.load.kind !== 'none');
	const running = $derived(ctrl.phase === 'hold');
	const previous = $derived(
		(ctrl.previous?.sets ?? []).map((s) => formatDuration(s.result.holdS ?? 0)).join(' · ')
	);
	const sideLabel = $derived(ctrl.side === 'left' ? STR['L-20'].left : STR['L-20'].right);

	const goal = $derived(running ? 'arrêter' : ctrl.holdCountingDown ? 'annuler' : 'lancer');
	const word = $derived(running || ctrl.holdCountingDown ? 'stop' : 'go');
	const hint = $derived(`Dis «\u00a0${word}\u00a0» ou maintiens pour ${goal}`);

	function tap() {
		if (ctrl.sideSwitching) ctrl.skipSideSwitch();
		else if (running) void ctrl.stopHold();
		else if (ctrl.holdCountingDown) ctrl.cancelHold();
		else ctrl.startHold();
	}
</script>

{#if cur}
	<Posture posed>
		<SessionHeader posed />
		<VoiceBanner />
		<div class="body" data-testid="hold-screen">
			<div class="head">
				<div class="name" style:view-transition-name={VT_NAMES.exerciseTitle}>
					<FitTitle text={cur.name} testid="hold-title" />
				</div>
				<span class="data">Série {setLabel(cur)}</span>
			</div>
			{#if ctrl.unilateral}
				<div class="ctx" data-testid="side-label">
					{ctrl.sideSwitching ? STR['L-20'].switch : sideLabel}
				</div>
			{/if}
			{#if loaded || cur.exercise?.cue}
				<div class="hs-cue" data-testid="hold-context">
					{#if loaded}<b>{formatLoad(cur.planned.load, ctrl.equipment)}</b>{/if}
					{loaded && cur.exercise?.cue ? '· ' : ''}{cur.exercise?.cue ?? ''}
				</div>
			{/if}

			<HoldToConfirm
				testid="hold-zone"
				haptic={false}
				disabledUntil={hf.lockedUntil}
				label={ctrl.sideSwitching
					? STR['L-20'].switch
					: running
						? 'Arrêter le chrono'
						: ctrl.holdCountingDown
							? 'Annuler'
							: 'Lancer le chrono'}
				onconfirm={tap}
			>
				<div class="surface" style:view-transition-name={VT_NAMES.heroNumber}>
					{#if ctrl.sideSwitching}
						<span class="hs-dir">Gauche → droite</span>
						<span class="count" data-testid="side-switch">
							<GhostDigits text={String(ctrl.sideSwitchRemainingS)} />
						</span>
					{:else if ctrl.holdCountingDown}
						<span class="count" data-testid="hold-countdown">
							<GhostDigits text={String(ctrl.holdCountdownS)} />
						</span>
						<span class="data dust">prépare-toi</span>
					{:else}
						<HoldTimer elapsed={ctrl.holdElapsedS} {target} previous={previous || undefined} />
					{/if}
				</div>
			</HoldToConfirm>

			<div class="foot">
				<VoiceFooter {hint} touch={`Maintiens l’écran pour ${goal}`} />
			</div>
		</div>
	</Posture>
{/if}

<style>
	.body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: var(--s-2) var(--pad) 0;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--s-3);
		min-width: 0;
	}
	.head > .data {
		flex: none;
	}
	/* The instruction is a sentence: Archivo 17 (vision v4 §4) */
	.hs-cue {
		margin-top: var(--s-1);
		font: var(--t-body);
		color: var(--dust);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}
	.hs-cue b {
		color: var(--bone);
	}
	.name {
		min-width: 0;
	}
	.ctx {
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	.body > :global(.hold) {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.surface {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 0;
		container-type: inline-size;
	}
	.hs-dir {
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	.count {
		font: var(--t-giant);
		font-size: min(240px, 50cqi);
		font-variant-numeric: tabular-nums;
	}
	.foot {
		display: flex;
		border-top: 1px solid var(--line);
		padding: var(--s-4) 0 var(--s-5);
	}
</style>
