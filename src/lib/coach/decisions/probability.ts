// Decision by probability (ml/MODELE.md section 5): the heaviest achievable load whose probability of
// holding the bottom of the range at the target reserve reaches p*, with reps given set by set.

import { type IntraSessionDecay, type StrengthFilter, zOf } from '../estimators/model';

export interface LoadedOptions {
	/** Achievable loads in kg, ascending. */
	loads: readonly number[];
	/** Load of the last session (kg), null when there is none. */
	lastLoad: number | null;
	lastFailed: boolean;
	lo: number;
	hi: number;
	rirTarget: number;
	sets: number;
	decay?: IntraSessionDecay | null;
	rest?: number;
	pStar: number;
	/** Highest index allowed (freeze); the pick never goes above. */
	capIdx?: number;
}

export interface LoadedDecision {
	load: number;
	/** Index in `loads`. */
	index: number;
	reps: number;
	repsBySet: number[];
	/** P(last set holds the bottom of the range at the target reserve). */
	prob: number;
	/** Top of the range holds at p* on the heaviest load: time to climb the ladder. */
	ladder: boolean;
	terms: { e1rm: number; e1rmLow: number; weeklyChange: number; confidence: number };
}

/** Index of the heaviest load not above kg (0 when all are above). */
export function indexNotAbove(loads: readonly number[], kg: number): number {
	let idx = 0;
	for (let i = 0; i < loads.length; i++) if (loads[i] <= kg + 1e-9) idx = i;
	return idx;
}

/** Reps per set at a given load: intra-session fatigue lowers what can be held (e.g. 12, 12, 11). */
export function repsForLoad(
	f: StrengthFilter,
	w: number,
	o: Pick<LoadedOptions, 'lo' | 'hi' | 'rirTarget' | 'sets' | 'decay' | 'rest'>
): number[] {
	return Array.from({ length: o.sets }, (_, j) =>
		Math.max(
			o.lo,
			Math.min(
				o.hi,
				Math.floor(f.predictFailureReps(w, o.decay ? o.decay.factor(j, o.rest) : 1) - o.rirTarget)
			)
		)
	);
}

export function decideLoaded(f: StrengthFilter, o: LoadedOptions): LoadedDecision {
	const last = o.sets - 1;
	const dec = o.decay ? o.decay.factor(last, o.rest) : 1;
	const top = o.loads.length - 1;
	// Guards before: one step up at most, never up after a failure.
	let maxIdx: number;
	if (o.lastLoad == null) maxIdx = top;
	else {
		const iLast = indexNotAbove(o.loads, o.lastLoad);
		maxIdx = o.lastFailed ? iLast : Math.min(top, iLast + 1);
	}
	if (o.capIdx !== undefined) maxIdx = Math.min(maxIdx, o.capIdx);
	let pick: { i: number; w: number; p: number } | null = null;
	for (let i = maxIdx; i >= 0; i--) {
		const w = o.loads[i];
		const p = f.probAtLeast(o.lo + o.rirTarget, w, dec);
		if (p >= o.pStar) {
			pick = { i, w, p };
			break;
		}
	}
	if (!pick) {
		const w = o.loads[0];
		pick = { i: 0, w, p: f.probAtLeast(o.lo + o.rirTarget, w, dec) };
	}
	const w = pick.w;
	const repsBySet = repsForLoad(f, w, o);
	const ladder = pick.i === top && f.probAtLeast(o.hi + o.rirTarget, pick.w, dec) >= o.pStar;
	const est = f.estimate();
	return {
		load: pick.w,
		index: pick.i,
		reps: repsBySet[0],
		repsBySet,
		prob: pick.p,
		ladder,
		terms: {
			e1rm: est.value,
			e1rmLow: est.low,
			weeklyChange: est.weeklyChange,
			confidence: f.confidence()
		}
	};
}

export interface BodyweightOptions {
	lo: number;
	hi: number;
	rirTarget: number;
	sets: number;
	decay?: IntraSessionDecay | null;
	rest?: number;
	pStar: number;
}

/** Bodyweight exercise: reps at the cautious quantile; the ladder moves on when the top of the range is safe. */
export function decideBodyweight(
	f: StrengthFilter,
	o: BodyweightOptions
): {
	reps: number;
	repsBySet: number[];
	ladder: boolean;
	terms: { capacity: number; confidence: number };
} {
	const z = zOf(o.pStar);
	const sd = f.sdLevel();
	const repsBySet = Array.from({ length: o.sets }, (_, j) =>
		Math.max(
			o.lo,
			Math.min(
				o.hi,
				Math.floor(
					Math.exp(f.m[0] - z * sd) * (o.decay ? o.decay.factor(j, o.rest) : 1) - o.rirTarget
				)
			)
		)
	);
	const ladder =
		f.probAtLeast(o.hi + o.rirTarget, 1, o.decay ? o.decay.factor(o.sets - 1, o.rest) : 1) >=
		o.pStar;
	return {
		reps: repsBySet[0],
		repsBySet,
		ladder,
		terms: { capacity: Math.exp(f.m[0]), confidence: f.confidence() }
	};
}
