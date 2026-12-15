import type { Load, SetMode } from '../../domain';
import type { ExSession } from '../journal';
import { setE1rm } from './strength';
import { mean } from '../util';

export type Trend = 'progress' | 'stable' | 'decline';

export interface ResponseEstimate {
	trend: Trend;
	/** Relative change per session. */
	slope: number;
	n: number;
}

/** Performance index of one session, in the unit of the exercise mode. */
export function sessionMetric(
	se: ExSession,
	mode: SetMode,
	loadKg: (l: Load) => number,
	rirBias = 0
): number {
	let best = 0;
	for (const s of se.sets) {
		let v: number | null;
		if (mode === 'isometric') v = s.result.holdS;
		else if (mode === 'bodyweight_reps')
			v = s.result.reps ? s.result.reps + (s.result.rir ?? 2) : null;
		else v = setE1rm(s, loadKg(s.result.load), rirBias);
		if (v && v > best) best = v;
	}
	return best;
}

/** Least-squares slope over the last 6 sessions, as a fraction of the mean per session. */
export function estimateResponse(
	sessions: readonly ExSession[],
	mode: SetMode,
	loadKg: (l: Load) => number,
	rirBias = 0
): ResponseEstimate {
	const ys = sessions
		.slice(-6)
		.map((s) => sessionMetric(s, mode, loadKg, rirBias))
		.filter((v) => v > 0);
	const n = ys.length;
	if (n < 3) return { trend: 'stable', slope: 0, n };
	const mx = (n - 1) / 2;
	const my = mean(ys);
	let num = 0;
	let den = 0;
	ys.forEach((y, i) => {
		num += (i - mx) * (y - my);
		den += (i - mx) ** 2;
	});
	const slope = num / den / my;
	return { trend: slope > 0.01 ? 'progress' : slope < -0.01 ? 'decline' : 'stable', slope, n };
}
