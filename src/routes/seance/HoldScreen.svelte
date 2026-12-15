<script lang="ts">
	import { HoldTimer, Posture } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
	import { getSessionController } from '$lib/session';
	import SessionHeader from './SessionHeader.svelte';

	const ctrl = getSessionController();

	const cur = $derived(ctrl.current);
	const target = $derived(cur?.planned.holdS ?? 0);
	const running = $derived(ctrl.phase === 'hold');
	const previous = $derived(
		(ctrl.previous?.sets ?? []).map((s) => formatDuration(s.result.holdS ?? 0)).join(' · ')
	);

	function tap() {
		if (running) void ctrl.stopHold();
		else if (ctrl.holdCountingDown) ctrl.cancelHold();
		else ctrl.startHold();
	}
</script>

{#if cur}
	<Posture posed>
		<SessionHeader />
		<div class="body">
			<div class="head">
				<span class="title name">{cur.name}</span>
				<span class="mono serie">SÉRIE <b class="plate">{cur.setIndex + 1}</b>/{cur.setCount}</span>
			</div>
			<div class="mono dust meta">{cur.exercise?.cue} · cible {target} s</div>

			<button
				type="button"
				class="surface"
				aria-label={running
					? 'Arrêter le chrono'
					: ctrl.holdCountingDown
						? 'Annuler'
						: 'Lancer le chrono'}
				onclick={tap}
			>
				{#if ctrl.holdCountingDown}
					<span class="count" data-testid="hold-countdown">{ctrl.holdCountdownS}</span>
					<span class="mono dust">prépare-toi</span>
				{:else}
					<HoldTimer elapsed={ctrl.holdElapsedS} {target} previous={previous || undefined} />
				{/if}
			</button>

			<div class="mono mute hint">
				{#if running}toucher l'écran = arrêter{:else if ctrl.holdCountingDown}toucher l'écran =
					annuler{:else}toucher l'écran = lancer · décompte 3-2-1{/if}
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
		padding: 6px var(--pad) 0;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.name {
		font-size: 44px;
	}
	.serie {
		font-size: 16px;
	}
	.meta {
		font-size: 13px;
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
		font: 800 250px/0.85 var(--f-display);
		font-variant-numeric: tabular-nums;
	}
	.hint {
		font-size: 11px;
		text-align: center;
		padding: 16px 0 26px;
		letter-spacing: 0.06em;
	}
</style>
