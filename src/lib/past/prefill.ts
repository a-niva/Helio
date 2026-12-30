import type { PickRow } from '$lib/coach-view/pick';
import type { LastPerformance } from '$lib/db/views/session';
import type { PastSet } from './build';

const DEFAULT_REPS = 8;
const DEFAULT_HOLD_S = 30;

/** The last performance when there is one, else the coach's starting values. */
export function prefillSets(row: PickRow, last: LastPerformance | null): PastSet[] {
	const iso = row.sets[0].mode === 'isometric';
	const values = last
		? last.sets.map((s) => ({ load: s.result.load, reps: s.result.reps, holdS: s.result.holdS }))
		: row.sets.map((s) => ({
				load: s.load,
				reps: s.plannedReps ?? s.repsMax,
				holdS: s.holdS
			}));
	return values.map((v) => ({
		load: v.load,
		reps: iso ? null : Math.max(1, v.reps ?? DEFAULT_REPS),
		holdS: iso ? Math.max(1, v.holdS ?? DEFAULT_HOLD_S) : null
	}));
}
