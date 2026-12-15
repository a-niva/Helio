import type { EffSet } from '../journal';

/** Weight of a set in the 7 d / 28 d load ratio: harder sets (smaller reserve) count more. */
export function intensityOf(s: EffSet): number {
	const rir = s.result.rir ?? 2;
	return 1 + Math.max(0, 2 - rir) * 0.25;
}
