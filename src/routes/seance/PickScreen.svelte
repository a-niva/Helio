<script lang="ts">
	/**
	 * S28: choose what comes next (free session, nothing pending). In hand the picker fills the
	 * screen; posed (phone flat) only the session clock shows, picking needs a screen.
	 */
	import { goReplace } from '$lib/nav/back';
	import { PosedLayout, Button } from '$lib/ui';
	import { formatClock } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';
	import ExercisePicker from './ExercisePicker.svelte';
	import SessionHeader from './SessionHeader.svelte';
	import VoiceBanner from './posee/VoiceBanner.svelte';
	import { getHandsFree } from './posee/live.svelte';

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const empty = $derived((ctrl.session?.sets.length ?? 0) === 0);
	const clock = $derived(formatClock(ctrl.elapsedMs / 1000));
	const fit = $derived(
		Math.floor(96 / [...clock].reduce((w, c) => w + (c === ':' ? 0.24 : 0.48), 0))
	);

	function finish() {
		// An empty free session leaves no trace; back to Aujourd'hui right away.
		if (empty)
			void ctrl.discardEmpty().then((ok) => {
				if (ok) void goReplace('/aujourdhui');
			});
		else ctrl.requestSummary();
	}
</script>

{#if hf.posed}
	<div class="pk-posed" data-testid="pick-screen" data-posed="true">
		<PosedLayout>
			{#snippet header()}
				<SessionHeader posed />
				<VoiceBanner />
			{/snippet}
			{#snippet context()}
				<span>{STR['L-34'].free}</span>
			{/snippet}
			{#snippet main()}
				<span class="pk-clock" style:--pk-fit={`${fit}cqi`} data-testid="pick-clock">{clock}</span>
			{/snippet}
			{#snippet footer()}
				<p class="pk-hint">{STR['L-36']}</p>
			{/snippet}
		</PosedLayout>
	</div>
{:else}
	<div class="pk" data-testid="pick-screen">
		<SessionHeader />
		<div class="scroll pk-body">
			<ExercisePicker
				mode={empty ? 'start' : 'next'}
				onpick={(row) => void ctrl.addExercise(row)}
			/>
		</div>
		<div class="dock">
			<Button variant="ghost" testid={empty ? 'pick-cancel' : 'pick-finish'} onclick={finish}>
				{empty ? STR['L-34'].cancel : STR['L-34'].end}
			</Button>
		</div>
	</div>
{/if}

<style>
	.pk,
	.pk-posed {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.pk-clock {
		font: var(--t-giant);
		font-size: min(240px, var(--pk-fit, 36cqi));
		font-variant-numeric: tabular-nums;
	}
	.pk-hint {
		margin: 0;
		font: var(--t-body);
		color: var(--dust);
	}
</style>
