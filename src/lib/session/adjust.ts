import type { HelioEvent, Load, PlannedSet, SetAdjustment, SetResult, Tempo } from '$lib/domain';
import { loadKg } from './spoken';

/** In-session coach corrections for the sets still to do (pure, recomputed from the journal). */
export type AdjustFn = (
	events: readonly HelioEvent[],
	sessionId: string,
	setEventId: string
) => SetAdjustment[];

/**
 * Overlays the coach's in-session corrections on a planned set (spec/03 « Ajustement en séance »).
 * Only blocks planned by the coach (with a suggestion) are adjusted; « sets » (bonus set) is ignored.
 */
export function applyAdjustments(
	planned: PlannedSet,
	adjustments: readonly SetAdjustment[],
	blockId: string,
	setIndex: number
): PlannedSet {
	if (planned.suggestionId === null) return planned;
	let out = planned;
	for (const a of adjustments) {
		if (a.blockId !== blockId || a.setIndex !== setIndex) continue;
		const { field, value, id } = a.suggestion;
		const tag = { source: 'coach' as const, suggestionId: id };
		if (field === 'load') out = { ...out, ...tag, load: value as Load };
		else if (field === 'reps' && typeof value === 'number')
			out = { ...out, ...tag, plannedReps: value };
		else if (field === 'hold' && typeof value === 'number') out = { ...out, ...tag, holdS: value };
		else if (field === 'tempo') out = { ...out, ...tag, tempo: value as Tempo };
	}
	return out;
}

const sameLoad = (a: Load, b: Load) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The load the user chose for a set holds for the following ones, unless the coach corrected them
 * after that set or the plan asked for another load anyway. Heavier than planned: the reps really
 * done are the target.
 */
export function carryLoad(
	/** Next set as planned, and the same once the coach's in-session corrections are applied. */
	raw: PlannedSet,
	adjusted: PlannedSet,
	/** The last set done, as planned and as done. */
	previous: PlannedSet | undefined,
	result: Pick<SetResult, 'load' | 'reps'>
): PlannedSet {
	if (!previous || !sameLoad(raw.load, adjusted.load)) return adjusted;
	if (sameLoad(result.load, previous.load) || !sameLoad(raw.load, previous.load)) return adjusted;
	const heavier = (loadKg(result.load) ?? 0) > (loadKg(previous.load) ?? 0);
	const reps =
		heavier && adjusted.plannedReps !== null && result.reps !== null
			? Math.max(1, adjusted.repsMin ?? 1, Math.min(adjusted.plannedReps, result.reps))
			: adjusted.plannedReps;
	return {
		...adjusted,
		load: result.load,
		plannedReps: reps,
		source: 'user',
		suggestionId: null
	};
}
