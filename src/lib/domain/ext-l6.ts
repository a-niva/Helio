import type { SetResult } from './session';

/** Values of one side of an unilateral set. */
export interface SideValues {
	reps: number | null;
	holdS: number | null;
}

/**
 * Unilateral set (P-08): ONE `SetLogged` carries both sides. `SetResult.reps` / `holdS` hold the
 * weaker side (what the coach compares to its targets), `side` stays 'both'. Journals written
 * before this extension have no `sides` and stay valid.
 */
export interface SetResultExt extends SetResult {
	sides?: { left: SideValues; right: SideValues };
}
