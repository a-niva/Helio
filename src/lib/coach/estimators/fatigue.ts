import type { Exercise, Muscle, RecoveryLevel } from '../../domain';
import { MUSCLES } from '../../domain';
import type { EffSet } from '../journal';
import { HOUR_MS } from '../util';

/** Half-life of the fatigue of one muscle, in hours (24 h for small, 72 h for large). */
export const HALF_LIFE_H: Record<Muscle, number> = {
	chest: 56,
	back: 56,
	shoulders: 48,
	biceps: 36,
	triceps: 40,
	quads: 72,
	glutes_hams: 72,
	core: 24
};

const LEVEL_1 = 1.5;
const LEVEL_2 = 3.5;

export function intensityOf(s: EffSet): number {
	const rir = s.result.rir ?? 2;
	return 1 + Math.max(0, 2 - rir) * 0.25;
}

/** Weighted volume per muscle with exponential decay. */
export function muscleFatigue(
	sets: readonly EffSet[],
	exercise: (id: string) => Exercise | undefined,
	now: number
): Record<Muscle, number> {
	const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
	for (const s of sets) {
		if (s.at > now) continue;
		const ex = exercise(s.exerciseId);
		if (!ex) continue;
		const dtH = (now - s.at) / HOUR_MS;
		const base = s.w * intensityOf(s);
		for (const m of ex.primary) out[m] += base * Math.pow(0.5, dtH / HALF_LIFE_H[m]);
		for (const m of ex.secondary) out[m] += 0.5 * base * Math.pow(0.5, dtH / HALF_LIFE_H[m]);
	}
	return out;
}

export function recoveryLevels(fatigue: Record<Muscle, number>): Record<Muscle, RecoveryLevel> {
	const out = {} as Record<Muscle, RecoveryLevel>;
	for (const m of MUSCLES) out[m] = fatigue[m] < LEVEL_1 ? 0 : fatigue[m] < LEVEL_2 ? 1 : 2;
	return out;
}
