/* Pure list, set and gesture logic of the exercise editor. */
import type { Load } from '$lib/domain';
import { formatNumber } from '$lib/ui/format';

export const MAX_SETS = 10;
const SWIPE_RATIO = 0.35;
const FLING_PX_MS = 0.6;
const FLING_MIN_PX = 40;

export interface EditorSet {
	load: Load;
	reps: number | null;
	holdS: number | null;
}

export interface EditorItem {
	/** No planned number of sets: the count can't be chosen. */
	open?: boolean;
	/** Sets done before these ones: numbering goes on from there. */
	offset?: number;
	id: string;
	exerciseId: string;
	name: string;
	sets: EditorSet[];
	/** Number of sets already done: read-only, and the exercise can't be removed or replaced. */
	locked?: number;
	/** Line under the name; computed from the sets when missing. */
	sub?: string;
}

/** `ids` with `id` at position `to`, or null when nothing moves. */
export function moveId(ids: readonly string[], id: string, to: number): string[] | null {
	const from = ids.indexOf(id);
	if (from < 0 || to < 0 || to >= ids.length || to === from) return null;
	const out = [...ids];
	out.splice(from, 1);
	out.splice(to, 0, id);
	return out;
}

export function shiftId(ids: readonly string[], id: string, delta: -1 | 1): string[] | null {
	const from = ids.indexOf(id);
	return from < 0 ? null : moveId(ids, id, from + delta);
}

export function addSet(sets: EditorSet[]): EditorSet[] {
	const last = sets.at(-1);
	return !last || sets.length >= MAX_SETS ? sets : [...sets, { ...last }];
}

export function removeSet(sets: EditorSet[], index: number, locked = 0): EditorSet[] {
	return sets.length <= 1 || index < locked ? sets : sets.filter((_, i) => i !== index);
}

export function patchSet(
	sets: EditorSet[],
	index: number,
	patch: Partial<EditorSet>,
	locked = 0
): EditorSet[] {
	return index < locked ? sets : sets.map((s, i) => (i === index ? { ...s, ...patch } : s));
}

/** True when every set still to do is the same: they can then be edited as one. */
export function isUniform(sets: readonly EditorSet[], locked = 0): boolean {
	const rest = sets.slice(locked);
	const key = (x: EditorSet) => JSON.stringify([x.reps, x.holdS, x.load]);
	return rest.every((x) => key(x) === key(rest[0]));
}

/** `n` sets still to do, after the locked ones; new sets copy the last one. */
export function setCount(sets: EditorSet[], n: number, locked = 0): EditorSet[] {
	const total = Math.min(MAX_SETS, locked + Math.max(1, n));
	const last = sets.at(-1);
	if (!last) return sets;
	return Array.from({ length: total }, (_, i) => sets[i] ?? { ...last });
}

export function patchRest(sets: EditorSet[], patch: Partial<EditorSet>, locked = 0): EditorSet[] {
	return sets.map((x, i) => (i < locked ? x : { ...x, ...patch }));
}

/** "3 × 10", "2 séries · 8 / 6", "3 × 45 s". */
export function schemeText(sets: readonly EditorSet[]): string {
	const hold = sets.some((s) => s.holdS !== null);
	const values = sets.map((s) => formatNumber((hold ? s.holdS : s.reps) ?? 0));
	const unit = hold ? '\u00a0s' : '';
	return values.every((v) => v === values[0])
		? `${sets.length}\u00a0×\u00a0${values[0] ?? 0}${unit}`
		: `${sets.length}\u00a0séries · ${values.join(' / ')}${unit}`;
}

/** A swipe to the left, far or fast enough. */
export function swipeRemoves(dx: number, width: number, elapsedMs: number): boolean {
	if (dx >= 0) return false;
	const d = -dx;
	return d >= width * SWIPE_RATIO || (d > FLING_MIN_PX && d / Math.max(1, elapsedMs) > FLING_PX_MS);
}

/** Position where the row dragged by `dy` would drop, from the rows' vertical centres. */
export function dragTarget(mids: readonly number[], from: number, dy: number): number {
	const centre = mids[from] + dy;
	let to = from;
	mids.forEach((m, i) => {
		if (i < from && centre < m) to = Math.min(to, i);
		if (i > from && centre > m) to = Math.max(to, i);
	});
	return to;
}
