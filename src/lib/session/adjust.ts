import type { HelioEvent, Load, PlannedSet, SetAdjustment, Tempo } from '$lib/domain';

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
