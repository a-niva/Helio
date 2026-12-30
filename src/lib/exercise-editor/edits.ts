/* Edits of a proposed session, as pure data: what the sheet and the Plan tab change, and how it
   applies to the coach's plan. Entries are keyed by exercise, not by `blockId`: the coach gives new
   block ids every time the clock ticks. */
import type { ExerciseBlock, PlannedSet, SessionPlan, Suggestion } from '$lib/domain';
import type { EditorSet } from './ops';

export interface Entry {
	key: string;
	block: ExerciseBlock;
	/** Coach suggestion behind the sets, when known. */
	suggestion: Suggestion | null;
	/** The user chose these values or this exercise: a fresh coach plan must not overwrite them. */
	touched: boolean;
}

export interface SessionEdits {
	order?: string[];
	removed?: string[];
	/** « Proposer une autre séance »: exercises to steer away from. */
	avoid?: string[];
	/** Key -> the exercise picked in its place. */
	replaced?: Record<string, Entry>;
	sets?: Record<string, { exerciseId: string; sets: EditorSet[] }>;
	added?: Entry[];
}

export function hasEdits(e: SessionEdits): boolean {
	return !!(
		e.order?.length ||
		e.removed?.length ||
		e.added?.length ||
		Object.keys(e.replaced ?? {}).length ||
		Object.keys(e.sets ?? {}).length
	);
}

export function toEditorSets(block: ExerciseBlock): EditorSet[] {
	return block.sets.map((s) => ({
		load: s.load,
		reps: s.mode === 'isometric' ? null : (s.plannedReps ?? s.repsMax ?? 1),
		holdS: s.holdS
	}));
}

/** The block with the user's values. Untouched sets keep everything the coach said about them. */
export function applySets(block: ExerciseBlock, values: readonly EditorSet[]): ExerciseBlock {
	const before = toEditorSets(block);
	const sets = values.map((v, index): PlannedSet => {
		const at = Math.min(index, block.sets.length - 1);
		const base = block.sets[at];
		const was = before[at];
		if (JSON.stringify(v) === JSON.stringify(was)) return { ...base, index };
		const repsChanged = v.reps !== was.reps;
		return {
			...base,
			index,
			load: v.load,
			plannedReps: v.reps,
			holdS: v.holdS,
			// A hand-picked number of reps replaces the target range.
			repsMin: repsChanged ? null : base.repsMin,
			repsMax: repsChanged ? null : base.repsMax,
			source: 'user',
			suggestionId: null
		};
	});
	return { ...block, sets };
}

export function entriesOf(plan: SessionPlan, suggestions: readonly Suggestion[] = []): Entry[] {
	const seen = new Map<string, number>();
	return plan.blocks.map((block) => {
		const n = (seen.get(block.exerciseId) ?? 0) + 1;
		seen.set(block.exerciseId, n);
		const id = block.sets[0]?.suggestionId;
		return {
			key: n > 1 ? `${block.exerciseId}#${n}` : block.exerciseId,
			block,
			suggestion: suggestions.find((s) => s.id === id) ?? null,
			touched: false
		};
	});
}

/** The exercise chosen in the picker, with the coach's starting values. */
export function entryFromPick(row: {
	exerciseId: string;
	sets: PlannedSet[];
	restS: number;
	suggestion: Suggestion;
}): Omit<Entry, 'key'> {
	return {
		block: {
			blockId: '',
			exerciseId: row.exerciseId,
			sets: row.sets,
			restS: row.restS,
			supersetWith: null,
			rung: row.suggestion.rung ?? 'reps'
		},
		suggestion: row.suggestion,
		touched: true
	};
}

export function reorderEntries(entries: readonly Entry[], keys: readonly string[]): Entry[] {
	return keys.flatMap((k) => entries.find((e) => e.key === k) ?? []);
}

export function setEntrySets(
	entries: readonly Entry[],
	key: string,
	sets: readonly EditorSet[]
): Entry[] {
	return entries.map((e) =>
		e.key === key ? { ...e, block: applySets(e.block, sets), touched: true } : e
	);
}

/** A new key for an added exercise, never reused. */
export function addedKey(existing: readonly Entry[]): string {
	const n = existing.reduce((max, e) => Math.max(max, Number(/^x(\d+)$/.exec(e.key)?.[1] ?? 0)), 0);
	return `x${n + 1}`;
}

export interface RemovedEntry {
	entry: Entry;
	/** Rank in the full order, to show it where it was. */
	index: number;
}

/** The session entries with the edits applied, removed ones apart. */
export function sessionEntries(
	base: readonly Entry[],
	edits: SessionEdits
): { kept: Entry[]; removed: RemovedEntry[]; all: Entry[] } {
	const replaced = edits.replaced ?? {};
	const own = base.map((e): Entry => {
		const pick = replaced[e.key];
		if (!pick) return e;
		return {
			key: e.key,
			block: {
				...pick.block,
				blockId: e.block.blockId,
				supersetWith: e.block.supersetWith
			},
			suggestion: pick.suggestion,
			touched: true
		};
	});
	const present = new Set(own.map((e) => e.block.exerciseId));
	const added = (edits.added ?? [])
		.map((e) => (replaced[e.key] ? { ...replaced[e.key], key: e.key } : e))
		.filter((e) => !present.has(e.block.exerciseId));
	const rank = new Map((edits.order ?? []).map((k, i) => [k, i]));
	const all = [...own, ...added]
		.map((e, i) => ({ e, i }))
		.sort((x, y) => (rank.get(x.e.key) ?? x.i) - (rank.get(y.e.key) ?? y.i) || x.i - y.i)
		.map(({ e }) => {
			const s = edits.sets?.[e.key];
			return s && s.exerciseId === e.block.exerciseId
				? { ...e, block: applySets(e.block, s.sets), touched: true }
				: e;
		});
	const out = new Set(edits.removed ?? []);
	return {
		kept: all.filter((e) => !out.has(e.key)),
		removed: all.flatMap((entry, index) => (out.has(entry.key) ? [{ entry, index }] : [])),
		all
	};
}

/** Same rough cost as the Préparer duration: setup, sets and rests. */
export function blockCost(b: ExerciseBlock): number {
	const s = b.sets[0];
	const setS = s?.mode === 'isometric' ? (s.holdS ?? 30) + 5 : (s?.plannedReps ?? 10) * 3 + 10;
	return 45 + b.sets.length * setS + Math.max(0, b.sets.length - 1) * b.restS;
}

/**
 * The block ids of `plan` are kept for its own blocks; the others get one in the same session.
 * Superset links to a missing block are dropped.
 */
export function assemblePlan(plan: SessionPlan, entries: readonly Entry[]): SessionPlan {
	const own = new Set(plan.blocks.map((b) => b.blockId));
	const used = new Set<string>();
	const blocks = entries.map((e) => {
		let blockId = e.block.blockId;
		// Named after the key: stable while the list is reordered or filtered.
		if (!own.has(blockId) || used.has(blockId)) blockId = `${plan.sessionId}-${e.key}`;
		used.add(blockId);
		return { ...e.block, blockId };
	});
	const ids = new Set(blocks.map((b) => b.blockId));
	const linked = blocks.map((b) =>
		b.supersetWith && !ids.has(b.supersetWith) ? { ...b, supersetWith: null } : b
	);
	const all = plan.blocks.reduce((a, b) => a + blockCost(b), 0);
	const share = all > 0 ? linked.reduce((a, b) => a + blockCost(b), 0) / all : 1;
	return {
		...plan,
		blocks: linked,
		estimatedMin: Math.max(linked.length ? 5 : 0, Math.round(plan.estimatedMin * share))
	};
}
