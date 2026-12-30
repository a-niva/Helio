<!--
  Look at a coming session: from Aujourd’hui on a rest or finished day (read-only), and from each day
  of Plan (editable, for the next occurrence of that day). No yellow: nothing starts from here unless
  the caller offers it.
-->
<script lang="ts">
	import { exerciseById } from '$lib/catalog';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import type { PickInput, PickRow } from '$lib/coach-view/pick';
	import type { Equipment } from '$lib/domain';
	import {
		addedKey,
		entryFromPick,
		reorderEntries,
		setEntrySets,
		toEditorSets,
		type EditorItem,
		type Entry
	} from '$lib/exercise-editor';
	import ExerciseListEditor from '$lib/exercise-editor/ExerciseListEditor.svelte';
	import PickSheet from '$lib/exercise-editor/PickSheet.svelte';
	import { Button, ListRow, Sheet, TextAction, scrollFade } from '$lib/ui';
	import { blockScheme, blockValue, type TodayRow } from './today';

	interface Editor {
		entries: Entry[];
		equipment: Equipment;
		input: PickInput;
		haptics: boolean;
		/** The list differs from the coach's proposal. */
		edited: boolean;
		/** null = back to the coach's proposal. */
		onchange: (entries: Entry[] | null) => void;
	}

	let {
		open = $bindable(false),
		kicker,
		title,
		minutes,
		rows,
		actionLabel,
		onaction,
		editor
	}: {
		open?: boolean;
		kicker: string;
		title: string;
		minutes: number;
		rows: readonly TodayRow[];
		actionLabel?: string;
		onaction?: () => void;
		editor?: Editor;
	} = $props();

	const kept = $derived(rows.filter((r) => !r.removed));
	const count = $derived(editor ? editor.entries.length : kept.length);

	function icon(r: TodayRow) {
		const ex = exerciseById(r.exerciseId);
		return ex ? exerciseIcon(ex) : 'dumbbell';
	}

	const items = $derived<EditorItem[]>(
		(editor?.entries ?? []).map((e) => ({
			id: e.key,
			exerciseId: e.block.exerciseId,
			name: exerciseById(e.block.exerciseId)?.name ?? 'Exercice retiré',
			sub: blockScheme(e.block),
			sets: toEditorSets(e.block)
		}))
	);
	const entryOf = (key: string) => editor?.entries.find((e) => e.key === key);

	let openId = $state<string | null>(null);
	let live = $state('');
	let picking = $state(false);
	/** Key of the exercise the picker replaces; null = it adds one. */
	let replacing = $state<string | null>(null);

	$effect(() => {
		if (open) return;
		openId = null;
		live = '';
		picking = false;
	});

	function choose(key: string | null) {
		replacing = key;
		picking = true;
	}

	function pick(row: PickRow) {
		if (!editor) return;
		const key = replacing ?? addedKey(editor.entries);
		const entry = { ...entryFromPick(row), key };
		// The picked block needs an id of its own to keep its row apart.
		entry.block.blockId = `pick-${key}-${row.exerciseId}`;
		editor.onchange(
			replacing
				? editor.entries.map((e) => (e.key === key ? entry : e))
				: [...editor.entries, entry]
		);
		live = replacing ? `Remplacé par ${row.name}` : `${row.name} ajouté`;
		openId = key;
		picking = false;
	}

	function remove(key: string) {
		if (!editor) return;
		const at = editor.entries.findIndex((e) => e.key === key);
		const entry = editor.entries[at];
		editor.onchange(editor.entries.filter((e) => e.key !== key));
		return () => editor?.onchange(editor.entries.toSpliced(at, 0, entry));
	}
</script>

<Sheet bind:open detent="full" column label={title}>
	<div class="pv" data-testid="preview-sheet">
		<header>
			<div class="t-label">{kicker}</div>
			<h2 class="pv-name">{title}</h2>
			<p class="t-small pv-sum">
				~{minutes}&nbsp;min · {count}&nbsp;exercice{count > 1 ? 's' : ''}
			</p>
		</header>
		<div class="pv-scroll" use:scrollFade={{ axis: 'y' }}>
			{#if editor}
				<ExerciseListEditor
					{items}
					equipment={editor.equipment}
					haptics={editor.haptics}
					bind:openId
					bind:live
					testids={{ item: 'preview-row' }}
					onreorder={(ids) => editor.onchange(reorderEntries(editor.entries, ids))}
					onremove={remove}
					onsets={(id, sets) => editor.onchange(setEntrySets(editor.entries, id, sets))}
					onreplace={choose}
					onadd={() => choose(null)}
				>
					{#snippet trailing(item)}
						{@const e = entryOf(item.id)}
						{#if e}<span class="pv-value">{blockValue(e.block, editor.equipment)}</span>{/if}
					{/snippet}
				</ExerciseListEditor>
				<p class="t-small pv-note">
					{editor.edited
						? 'Ta liste vaut pour la prochaine fois seulement.'
						: 'Le coach ajuste encore le jour même.'}
				</p>
				{#if editor.edited}
					<TextAction
						label="Revenir à la proposition du coach"
						testid="preview-reset"
						onclick={() => editor.onchange(null)}
					/>
				{/if}
			{:else}
				{#each kept as r (r.blockId)}
					<ListRow
						icon={icon(r)}
						title={r.name}
						sub={`${r.scheme} · ${r.muscle.toLowerCase()}`}
						value={r.value}
						wrap
						testid="preview-row"
					/>
				{/each}
				<p class="t-small pv-note">Le coach ajuste encore le jour même.</p>
			{/if}
		</div>
		{#if actionLabel && onaction}
			<Button variant="ghost" testid="preview-action" onclick={onaction}>{actionLabel}</Button>
		{/if}
	</div>
</Sheet>

{#if editor}
	<PickSheet
		bind:open={picking}
		input={editor.input}
		exclude={editor.entries.map((e) => e.block.exerciseId)}
		replacing={replacing ? (entryOf(replacing)?.block.exerciseId ?? null) : null}
		onpick={pick}
	/>
{/if}

<style>
	.pv {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		gap: var(--s-3);
	}
	.pv-name {
		margin: 0;
		font: var(--t-h1);
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	.pv-sum,
	.pv-note {
		color: var(--dust);
	}
	.pv-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}
	.pv-note {
		padding-block: var(--s-3);
	}
	.pv-value {
		font: 800 22px/1 var(--f-num);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
