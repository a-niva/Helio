<script lang="ts">
	/** An exercise with no planned number of sets: move on or stop, one tap each. */
	import type { PickRow } from '$lib/coach-view';
	import { getSessionController } from '$lib/session';
	import { Button, Sheet, STR } from '$lib/ui';
	import ExercisePicker from './ExercisePicker.svelte';

	const ctrl = getSessionController();
	let open = $state(false);

	function pick(row: PickRow) {
		open = false;
		void ctrl.addExercise(row);
	}
</script>

<div class="oa">
	<Button variant="ghost" testid="open-next" onclick={() => (open = true)}>Autre exercice</Button>
	<Button variant="ghost" testid="open-finish" onclick={() => ctrl.requestSummary()}>
		Terminer
	</Button>
</div>

<Sheet bind:open detent="full" column label={STR['L-34'].add}>
	<div class="oa-pick">
		<ExercisePicker mode="add" onpick={pick} />
	</div>
</Sheet>

<style>
	.oa {
		display: flex;
		gap: var(--s-2);
	}
	.oa > :global(*) {
		flex: 1;
	}
	.oa-pick {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
</style>
