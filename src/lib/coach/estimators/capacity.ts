import type { ExSession } from '../journal';
import { DEFAULT_RIR } from './strength';
import { clamp } from '../util';

export interface CapacityEstimate {
	/** Estimated reps at zero reserve. */
	reps: number;
	n: number;
}

/** Reps of a harder variant relative to the easier one it follows. */
export const VARIANT_FACTOR = 0.6;

/** Exponentially smoothed best set per session (reps + reserve). */
export function estimateCapacity(
	sessions: readonly ExSession[],
	rirBias = 0
): CapacityEstimate | null {
	let x: number | null = null;
	let n = 0;
	for (const se of sessions.slice(-6)) {
		let best = 0;
		for (const s of se.sets) {
			const r = s.result.reps;
			if (!r) continue;
			const rir = clamp((s.result.rir ?? DEFAULT_RIR) - rirBias, 0, 6);
			const v = (r + rir) * (s.w === 1 ? 1 : 0.9);
			if (v > best) best = v;
		}
		if (best <= 0) continue;
		x = x === null ? best : 0.6 * best + 0.4 * x;
		n++;
	}
	return x === null ? null : { reps: x, n };
}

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
