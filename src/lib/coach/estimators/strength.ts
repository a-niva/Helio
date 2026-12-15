import type { Load } from '../../domain';
import type { EffSet, ExSession } from '../journal';
import { clamp } from '../util';

export const DEFAULT_RIR = 2;
const MAX_EFF_REPS = 20;

export interface StrengthEstimate {
	/** Estimated one-rep max, in the scalar unit of the port (kg). */
	e1rm: number;
	/** One standard deviation of the estimate. */
	sigma: number;
	/** Number of sessions that fed the filter. */
	n: number;
}

/** Epley, on reps to failure = reps + (reserve corrected by the personal bias). */
export function setE1rm(s: EffSet, kg: number, rirBias = 0): number | null {
	const reps = s.result.reps;
	if (!reps || reps <= 0 || kg <= 0) return null;
	const rir = clamp((s.result.rir ?? DEFAULT_RIR) - rirBias, 0, 6);
	return kg * (1 + Math.min(reps + rir, MAX_EFF_REPS) / 30);
}

/** Load (scalar) expected to give `reps` with `rir` in reserve. */
export function loadForReps(e1rm: number, reps: number, rir: number): number {
	return e1rm / (1 + Math.min(reps + rir, MAX_EFF_REPS) / 30);
}

/** 1-D Kalman filter over per-session best estimates. Voice-announced sets weigh half. */
export function estimateStrength(
	sessions: readonly ExSession[],
	loadKg: (l: Load) => number,
	rirBias = 0
): StrengthEstimate | null {
	let x = 0;
	let p = 0;
	let n = 0;
	for (const se of sessions.slice(-12)) {
		let z = 0;
		let w = 1;
		for (const s of se.sets) {
			const v = setE1rm(s, loadKg(s.result.load), rirBias);
			if (v !== null && v > z) {
				z = v;
				w = s.w;
			}
		}
		if (z <= 0) continue;
		if (n === 0) {
			x = z;
			p = (0.12 * z) ** 2;
		} else {
			p += (0.02 * x) ** 2;
			const r = (0.06 * z) ** 2 / w;
			const k = p / (p + r);
			x += k * (z - x);
			p *= 1 - k;
		}
		n++;
	}
	return n ? { e1rm: x, sigma: Math.sqrt(p), n } : null;
}
