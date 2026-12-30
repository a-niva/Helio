<script lang="ts">
	import { Sheet, Stepper } from '$lib/ui';
	import { exerciseById } from '$lib/catalog';
	import { exerciseName, getSessionController } from '$lib/session';
	import LoadStepper from './LoadStepper.svelte';
	import { getHandsFree } from './posee/live.svelte';

	const ctrl = getSessionController();
	$effect(() => {
		if (ctrl.correctionOpen) return getHandsFree().mute();
	});

	const last = $derived(ctrl.lastSet);
	const exercise = $derived(last ? exerciseById(last.exerciseId) : undefined);
	const iso = $derived(last?.result.mode === 'isometric');

	// Nothing to correct once the set is gone (undone) or the window has closed.
	$effect(() => {
		if (ctrl.correctionOpen && !last) ctrl.correctionOpen = false;
	});
</script>

<Sheet bind:open={ctrl.correctionOpen} label="Corriger la série">
	{#if last}
		<div class="label head">
			Corriger · {exerciseName(last.exerciseId)} · série {last.setIndex + 1}
		</div>
		{#if !ctrl.canCorrect}
			<p class="data dust closed">Trop tard pour corriger cette série.</p>
		{/if}
		<div class="stack" class:off={!ctrl.canCorrect}>
			{#if iso}
				<div class="label">Durée</div>
				<Stepper
					label="Durée"
					unit="s"
					bind:value={() => last.result.holdS ?? 0, (v) => void ctrl.correct({ holdS: v })}
					step={1}
					min={0}
					max={600}
				/>
			{:else}
				<LoadStepper
					{exercise}
					equipment={ctrl.equipment}
					load={last.result.load}
					disabled={!ctrl.canCorrect}
					onchange={(load) => void ctrl.correct({ load })}
				/>
				<div class="label">Répétitions</div>
				<Stepper
					label="Répétitions corrigées"
					bind:value={() => last.result.reps ?? 0, (v) => void ctrl.correct({ reps: v })}
					min={0}
					max={99}
					decLabel="Moins une répétition"
					incLabel="Plus une répétition"
				/>
			{/if}
		</div>
	{/if}
</Sheet>

<style>
	.head {
		margin-bottom: var(--s-3);
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		padding-bottom: var(--s-2);
	}
	.off {
		pointer-events: none;
		opacity: 0.4;
	}
	.closed {
		margin-bottom: var(--s-3);
	}
</style>
