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
	import { baseId, isOpenBlock } from '$lib/session/blocks';

	const ctrl = getSessionController();

	const groups = $derived(
		ctrl.session
			? planGroups(ctrl.session, ctrl.equipment)
			: { done: [], current: [], todo: [], skipped: [] }
	);

	/** What is left to do, as the editor shows it: only the sets not done yet. */
	const pending = $derived(ctrl.pending);
	// A rewritten block takes a new id: rows are keyed on what survives it, so an unfolded
	// row stays open while its sets are tuned.
	const keys = $derived.by(() => {
		const seen: string[] = [];
		return pending.map((b) => {
			const base = `${baseId(b.blockId)}|${b.exerciseId}`;
			seen.push(base);
			return `${base}|${seen.filter((x) => x === base).length}`;
		});
	});
	const blockOf = (key: string) => pending[keys.indexOf(key)];
	const items = $derived<EditorItem[]>(
		pending.map((b, i) => ({
			id: keys[i],
			exerciseId: b.exerciseId,
			name: exerciseById(b.exerciseId)?.name ?? 'Exercice retiré',
			sets: toEditorSets(b),
			offset: doneOf(b),
			open: isOpenBlock(b.blockId),
			sub: subOf(b)
		}))
	);

	/** Sets already logged for this exercise, so the editor goes on numbering from there. */
	function doneOf(b: ExerciseBlock): number {
		const base = baseId(b.blockId);
		return ctrl.session?.sets.filter((s) => baseId(s.blockId) === base).length ?? 0;
	}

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
		void ctrl.rewritePending(ids.flatMap((id) => blockOf(id) ?? []));
	}

	function setSets(id: string, sets: EditorSet[]) {
		const target = blockOf(id);
		void ctrl.rewritePending(pending.map((b) => (b === target ? applySets(b, sets) : b)));
	}

	function remove(id: string) {
		const blockId = blockOf(id)?.blockId;
		if (!blockId) return;
		void ctrl.skipExercise(null, blockId);
		return () => void ctrl.resumeExercise(blockId);
	}

	function choose(id: string | null) {
		replacing = id ? (blockOf(id)?.blockId ?? null) : null;
		addOpen = true;
	}

	function pick(row: PickRow) {
		addOpen = false;
		if (replacing) {
			// the old id tells the controller whether the exercise was open-ended
			const block = {
				...entryFromPick(row).block,
				blockId: replacing,
				exerciseId: row.exerciseId
			};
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
				<Zone label="Fait" icon="done" testid="plan-done">
					{#each groups.done as r (r.blockId)}
						<div class="ps-line done" data-testid="plan-row">
							<ListRow
								wrap
								title={r.name}
								sub={`${r.setCount}\u00a0${r.setCount > 1 ? 'séries' : 'série'}`}
							/>
						</div>
					{/each}
				</Zone>
			{/if}
			<!-- the title only shows once there is something to tell it apart from -->
			<Zone label={groups.done.length > 0 ? 'À venir' : undefined}>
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
					onequipment={(e) => void ctrl.saveEquipment(e)}
				/>
			</Zone>
			{#if groups.skipped.length > 0}
				<Zone label="Passé" icon="close" testid="plan-skipped">
					{#each groups.skipped as r (r.blockId)}
						<div class="ps-line skipped" data-testid="plan-row">
							<ListRow wrap title={r.name} />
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
		{#if !ctrl.current?.open}
			<div class="ps-more">
				<Button variant="text" testid="plan-bonus" onclick={() => void ctrl.addBonusSet()}>
					<Icon name="add" size={20} />Série bonus
				</Button>
			</div>
		{/if}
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
	/* in session every target is 56 px */
	.ps-list :global(.mini button),
	.ps-list :global(.xe-icon),
	.ps-list :global(.xe-grip),
	.ps-list :global(.xe-load .sq) {
		width: var(--hit-session);
		height: var(--hit-session);
	}
	.ps-more :global(.btn) {
		min-height: var(--hit-session);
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
