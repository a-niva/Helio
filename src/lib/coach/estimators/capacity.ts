import type { ExSession } from '../journal';

/** Reps of a harder variant relative to the easier one it follows. */
export const VARIANT_FACTOR = 0.6;

/** Exponentially smoothed best hold per session (isometric exercises are rule-based). */
export function estimateHold(sessions: readonly ExSession[]): { holdS: number; n: number } | null {
	let x: number | null = null;
	let n = 0;
	for (const se of sessions.slice(-6)) {
		const best = Math.max(0, ...se.sets.map((s) => s.result.holdS ?? 0));
		if (best <= 0) continue;
		x = x === null ? best : 0.6 * best + 0.4 * x;
		n++;
	}
	return x === null ? null : { holdS: x, n };
}
