<script lang="ts">
	import { HoldTimer, Posture } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';
	import SessionHeader from './SessionHeader.svelte';

	const ctrl = getSessionController();

	const cur = $derived(ctrl.current);
	const target = $derived(cur?.planned.holdS ?? 0);
	const running = $derived(ctrl.phase === 'hold');
	const previous = $derived(
		(ctrl.previous?.sets ?? []).map((s) => formatDuration(s.result.holdS ?? 0)).join(' · ')
	);
	const sideLabel = $derived(ctrl.side === 'left' ? STR['L-20'].left : STR['L-20'].right);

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
		<div class="body" data-testid="hold-screen">
			<div class="head">
				<span class="title name">{cur.name}</span>
				<span class="data">Série {cur.setIndex + 1}/{cur.setCount}</span>
			</div>
			{#if ctrl.unilateral}
				<div class="ctx" data-testid="side-label">
					{ctrl.sideSwitching ? STR['L-20'].switch : sideLabel}
				</div>
			{/if}
			<div class="data dust">{cur.exercise?.cue} · cible {target}&nbsp;s</div>

			<button
				type="button"
				class="surface"
				aria-label={ctrl.sideSwitching
					? STR['L-20'].switch
					: running
						? 'Arrêter le chrono'
						: ctrl.holdCountingDown
							? 'Annuler'
							: 'Lancer le chrono'}
				onclick={tap}
			>
				{#if ctrl.sideSwitching}
					<span class="count" data-testid="side-switch">{ctrl.sideSwitchRemainingS}</span>
				{:else if ctrl.holdCountingDown}
					<span class="count" data-testid="hold-countdown">{ctrl.holdCountdownS}</span>
					<span class="data dust">prépare-toi</span>
				{:else}
					<HoldTimer elapsed={ctrl.holdElapsedS} {target} previous={previous || undefined} />
				{/if}
			</button>

			<div class="data dust hint">
				{#if running}Touche l'écran pour arrêter{:else if ctrl.holdCountingDown}Touche l'écran pour
					annuler{:else}Touche l'écran pour lancer · décompte 3-2-1{/if}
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
	}
	.name {
		font: var(--t-ctx);
		text-transform: uppercase;
		view-transition-name: exercise-title;
	}
	.ctx {
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	.surface {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 0;
	}
	.surface:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.count {
		font: var(--t-giant);
		font-variant-numeric: tabular-nums;
	}
	.hint {
		text-align: center;
		padding: var(--s-4) 0 var(--s-5);
	}
</style>
