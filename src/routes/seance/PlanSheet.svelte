<script lang="ts">
	import { exerciseById, EXERCISES } from '$lib/catalog';
	import { applySets, entryFromPick, toEditorSets } from '$lib/exercise-editor';
	import type { EditorItem, EditorSet } from '$lib/exercise-editor/ops';
	import ExerciseListEditor from '$lib/exercise-editor/ExerciseListEditor.svelte';
	import type { ExerciseBlock } from '$lib/domain';
	import type { PickRow } from '$lib/coach-view';
	import { Button, Icon, ListRow, Sheet, TextAction, Zone, scrollFade } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';
	import ExercisePicker from './ExercisePicker.svelte';
	import { getSessionController, planGroups } from '$lib/session';
	import { isOpenBlock } from '$lib/session/blocks';

	const ctrl = getSessionController();

	const groups = $derived(
		ctrl.session
			? planGroups(ctrl.session, ctrl.equipment)
			: { done: [], current: [], todo: [], skipped: [] }
	);

	/** What is left to do, as the editor shows it: only the sets not done yet. */
	const pending = $derived(ctrl.pending);
	const items = $derived<EditorItem[]>(
		pending.map((b) => ({
			id: b.blockId,
			exerciseId: b.exerciseId,
			name: exerciseById(b.exerciseId)?.name ?? 'Exercice retiré',
			sets: toEditorSets(b),
			sub: subOf(b)
		}))
	);

	function subOf(b: ExerciseBlock): string | undefined {
		if (b.blockId !== ctrl.session?.position?.blockId) return undefined;
		const n = ctrl.current?.number ?? 1;
		return isOpenBlock(b.blockId) ? `En cours · série ${n}` : 'En cours';
	}

	let addOpen = $state(false);
	/** Block being replaced from the picker; null = adding. */
	let replacing = $state<string | null>(null);
	// Free session with no block waiting: the list ends on a ghost line
	const openEnd = $derived(!!ctrl.session?.free && items.length === 0);
	const openText = $derived(
		`Ensuite : ${STR['L-37'].charAt(0).toLowerCase()}${STR['L-37'].slice(1)}`
	);

	function reorder(ids: string[]) {
		void ctrl.rewritePending(ids.flatMap((id) => pending.find((b) => b.blockId === id) ?? []));
	}

	function setSets(id: string, sets: EditorSet[]) {
		void ctrl.rewritePending(pending.map((b) => (b.blockId === id ? applySets(b, sets) : b)));
	}

	function remove(id: string) {
		void ctrl.skipExercise(null, id);
		return () => void ctrl.resumeExercise(id);
	}

	function choose(id: string | null) {
		replacing = id;
		addOpen = true;
	}

	function pick(row: PickRow) {
		addOpen = false;
		if (replacing) {
			const block = { ...entryFromPick(row).block, exerciseId: row.exerciseId };
			if (EXERCISES.some((e) => e.id === row.exerciseId))
				void ctrl.rewritePending(pending.map((b) => (b.blockId === replacing ? block : b)));
			return;
		}
		ctrl.planOpen = false;
		void ctrl.addExercise(row);
	}
</script>

<Sheet bind:open={ctrl.planOpen} detent="full" column label="La séance" title="La séance">
	<div class="ps-root" data-testid="plan-sheet">
		<div class="ps-list" use:scrollFade={{ axis: 'y' }}>
			{#if groups.done.length > 0}
				<Zone kicker label="Fait" testid="plan-done">
					{#each groups.done as r (r.blockId)}
						<div class="ps-line done" data-testid="plan-row">
							<ListRow
								wrap
								icon="done"
								title={r.name}
								sub={`Fait · ${r.setCount}\u00a0${r.setCount > 1 ? 'séries' : 'série'}`}
							/>
						</div>
					{/each}
				</Zone>
			{/if}
			<ExerciseListEditor
				{items}
				equipment={ctrl.equipment}
				haptics={ctrl.settings.feedback.haptics}
				testids={{ item: 'plan-row', add: 'plan-add-exercise' }}
				onreorder={reorder}
				onremove={remove}
				onsets={setSets}
				onreplace={(id) => choose(id)}
				onadd={() => choose(null)}
			/>
			{#if groups.skipped.length > 0}
				<Zone kicker label="Passé" testid="plan-skipped">
					{#each groups.skipped as r (r.blockId)}
						<div class="ps-line skipped" data-testid="plan-row">
							<ListRow wrap icon="close" title={r.name} sub="Passé" />
							<TextAction
								align="end"
								label="Reprendre"
								ariaLabel={`Reprendre ${r.name}`}
								onclick={() => void ctrl.resumeExercise(r.blockId)}
							/>
						</div>
					{/each}
				</Zone>
			{/if}
			{#if openEnd}
				<p class="ps-open" data-testid="plan-open-end">{openText}</p>
			{/if}
		</div>
		<div class="ps-more">
			<Button variant="text" testid="plan-bonus" onclick={() => void ctrl.addBonusSet()}>
				<Icon name="add" size={20} />Série bonus
			</Button>
		</div>
	</div>
</Sheet>

<Sheet bind:open={addOpen} detent="full" column label={STR['L-34'][replacing ? 'replace' : 'add']}>
	<div class="ps-pick">
		<ExercisePicker
			mode={replacing ? 'replace' : 'add'}
			exclude={pending.find((b) => b.blockId === replacing)?.exerciseId ?? null}
			onpick={pick}
		/>
	</div>
</Sheet>

<style>
	.ps-line {
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	/* R2: one inset rule between two rows, owned by the second */
	.ps-line + .ps-line {
		background: var(--rule-inset);
	}
	.ps-line :global(.lr) {
		flex: 1;
		width: auto;
		min-width: 0;
		min-height: var(--hit-session);
		background: none;
	}
	.ps-line.skipped :global(.lr-title) {
		text-decoration: line-through;
		color: var(--dust-on-slab);
	}
	.ps-root {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.ps-list {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.ps-more {
		flex: none;
		margin-top: var(--s-3);
		display: flex;
		justify-content: center;
		gap: var(--s-3);
	}
	.ps-more :global(.btn) {
		width: auto;
		flex: 1;
	}
	.ps-open {
		margin: var(--s-4) 0 0;
		padding: var(--s-3);
		min-height: var(--hit-session);
		display: flex;
		align-items: center;
		border: var(--b-1) dashed var(--line);
		border-radius: var(--r-1);
		font: var(--t-body);
		color: var(--dust);
	}
	.ps-pick {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
</style>
