import type { EffSet } from '../journal';
import { clamp, mean } from '../util';

/**
 * Personal reserve bias, in reps. For consecutive sets at the same load, the work
 * capacity (reps + declared reserve) should drop by about half a rep. A larger drop
 * means the reserve was declared too generously (positive bias: subtract it).
 */
export function rirBias(sets: readonly EffSet[]): number {
	const diffs: number[] = [];
	for (let i = 1; i < sets.length; i++) {
		const a = sets[i - 1];
		const b = sets[i];
		if (a.sessionId !== b.sessionId || a.exerciseId !== b.exerciseId) continue;
		if (a.result.rir === null || b.result.rir === null) continue;
		if (a.result.reps === null || b.result.reps === null) continue;
		if (JSON.stringify(a.result.load) !== JSON.stringify(b.result.load)) continue;
		diffs.push(a.result.reps + a.result.rir - (b.result.reps + b.result.rir) - 0.5);
	}
	if (diffs.length < 8) return 0;
	return Math.round(clamp(mean(diffs), -1.5, 1.5) * 2) / 2;
}
