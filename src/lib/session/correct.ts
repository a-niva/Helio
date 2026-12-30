import type { SetResult } from '$lib/domain';
import type { SetResultExt } from '$lib/domain/ext-l6';

/** Patch correcting the reps (or the time) of a set; a set done side by side gets it on both sides. */
export function withSides(result: SetResult, patch: Partial<SetResult>): Partial<SetResultExt> {
	const sides = (result as SetResultExt).sides;
	if (!sides || (patch.reps === undefined && patch.holdS === undefined)) return patch;
	const value = {
		reps: patch.reps !== undefined ? patch.reps : result.reps,
		holdS: patch.holdS !== undefined ? patch.holdS : result.holdS
	};
	return { ...patch, sides: { left: value, right: { ...value } } };
}
