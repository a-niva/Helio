// Coach model v3 (ml/MODELE.md): per-exercise Bayesian state model, ported from ml/reference/coach-model.mjs.
// Pure and deterministic: no randomness, fixed order of computation, float64 only.

import type { Muscle, SetChannel } from '../../domain';
import { RIR_FOUR_PLUS } from '../../domain/ext-l5';

export const MODEL_VERSION = 'coach-model/3.0.0';

export const PRIOR = {
	/** Endurance: pct(n) = 1 / (1 + (n-1)/k); k = 30 is about Epley. */
	k: 30,
	kGrid: [18, 21, 24, 27, 30, 33, 36, 40, 45],
	sdS0: 0.25,
	sdV0: 0.01,
	qS: 0.0002,
	qV: 0.00001,
	qGap: 0.002,
	detrain: 0.01,
	sdDay: 0.03,
	sdCount: 0.5,
	sdRirReported: 0.7,
	sdRirUnknown: 1.2,
	misPerRep: 0.004,
	announcedFactor: 2,
	decay: { delta: 0.06, beta: 0.04, sdDelta: 0.04, sdBeta: 0.03, sdObs: 0.08 },
	bias: { mean: 0, sd: 1.0, sdObs: 1.2 },
	gamma: { mean: 0.004, sd: 0.004, sdObs: 0.05 }
} as const;

/** Setting "Progression" (spec 07): probability required to hold the bottom of the range at the target reserve. */
export const P_STAR = { prudente: 0.8, standard: 0.7, ambitieuse: 0.6 } as const;

/** Active components. fitK is off: on the test bench it degrades decisions (k is hardly identifiable). */
export const FEATURES = {
	censoredUpdates: true,
	rirBias: true,
	intraSessionDecay: true,
	fitK: false
} as const;

/* ---------- Numerics ---------- */
const erf = (x: number): number => {
	// Abramowitz-Stegun 7.1.26, absolute error < 1.5e-7
	const s = Math.sign(x);
	const a = Math.abs(x);
	const t = 1 / (1 + 0.3275911 * a);
	const y =
		1 -
		((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
			t *
			Math.exp(-a * a);
	return s * y;
};
export const Phi = (z: number): number => 0.5 * (1 + erf(z / Math.SQRT2));
/** Normal quantile by bisection: exact and deterministic. */
export const zOf = (p: number): number => {
	let lo = -8;
	let hi = 8;
	for (let i = 0; i < 80; i++) {
		const m = (lo + hi) / 2;
		if (Phi(m) < p) lo = m;
		else hi = m;
	}
	return (lo + hi) / 2;
};

/* ---------- Reps <-> fraction of the maximal strength ---------- */
/** Fraction of 1RM holdable for n reps to failure. */
export const pct = (n: number, k: number): number => 1 / (1 + (n - 1) / k);
/** Reps to failure predicted for a load w, given log-strength s. */
export const repsAtFailure = (s: number, w: number, k: number): number =>
	1 + k * (Math.exp(s - Math.log(w)) - 1);

/* ---------- Strength filter (local trend: level + slope, in log) ---------- */
export type FilterMode = 'loaded' | 'bodyweight' | 'hold';

export interface ModelSet {
	reps: number;
	/** Load in kg (loaded mode only). */
	load?: number;
	/** Declared reserve: null/undefined = not declared; >= 4 = the "4+" bound. */
	rir?: number | null;
	/** Reps planned for this set (to spot "target reached"). */
	target?: number | null;
	/** Rank of the set in the exercise block, 0 = first. */
	setIndex?: number;
	/** Rest taken before this set, seconds. */
	rest?: number;
	channel?: SetChannel | 'tap';
}

export interface SessionCtx {
	rirTarget: number;
	bias?: number;
	decayFactor?: ((setIndex: number, rest?: number) => number) | null;
	/** Expected loss (log) due to muscle fatigue. */
	fatigueShift?: number;
	/** False keeps the innovation out of the drop detector (tired day, caution). */
	recordInnovation?: boolean;
	failed?: boolean;
}

export interface SessionUpdate {
	/** Standardised innovation (null when the session carried no information). */
	innovation: number | null;
	/** Innovation in log units, before the muscle-fatigue correction. */
	rawInnovation: number | null;
	logLik: number;
}

type Vec2 = [number, number];
type Mat2 = [Vec2, Vec2];

export class StrengthFilter {
	mode: FilterMode;
	k: number;
	m: Vec2;
	P: Mat2;
	/** Date (weeks) of the last update. */
	t: number | null = null;
	sessions = 0;
	/** Standardised innovations of the last sessions. */
	lastZ: number[] = [];

	constructor({ mode = 'loaded', s0, k = PRIOR.k }: { mode?: FilterMode; s0: number; k?: number }) {
		this.mode = mode;
		this.k = k;
		this.m = [s0, 0];
		this.P = [
			[PRIOR.sdS0 ** 2, 0],
			[0, PRIOR.sdV0 ** 2]
		];
	}

	clone(): StrengthFilter {
		const c = new StrengthFilter({ mode: this.mode, s0: this.m[0], k: this.k });
		c.m = [...this.m];
		c.P = [[...this.P[0]], [...this.P[1]]];
		c.t = this.t;
		c.sessions = this.sessions;
		c.lastZ = [...this.lastZ];
		return c;
	}

	/** Moves the state to date tWeeks. */
	predict(tWeeks: number): void {
		if (this.t === null) {
			this.t = tWeeks;
			return;
		}
		const d = Math.max(0, tWeeks - this.t);
		const gap = Math.max(0, d - 2);
		const [s, v] = this.m;
		const P = this.P;
		this.m = [s + v * d - PRIOR.detrain * gap, v];
		const p00 = P[0][0] + 2 * d * P[0][1] + d * d * P[1][1] + PRIOR.qS * d + PRIOR.qGap * gap;
		const p01 = P[0][1] + d * P[1][1];
		this.P = [
			[p00, p01],
			[p01, P[1][1] + PRIOR.qV * d]
		];
		this.t = tWeeks;
	}

	/** Widens the uncertainty on the level (change of movement, variant). */
	widen(sd: number): void {
		this.P = [
			[this.P[0][0] + sd * sd, this.P[0][1]],
			[this.P[1][0], this.P[1][1]]
		];
	}

	/** Log-strength observation drawn from one set (n = estimated reps to failure), and its variance. */
	observation(
		set: ModelSet,
		ctx: SessionCtx
	): {
		z: number;
		varZ: number;
		n: number;
	} {
		const { reps, rir, channel } = set;
		const setIndex = set.setIndex ?? 0;
		const bias = ctx.bias ?? 0;
		const decay = ctx.decayFactor ? ctx.decayFactor(setIndex, set.rest) : 1;
		const known = rir !== null && rir !== undefined;
		const rirTrue = known ? rir - bias : ctx.failed ? 0.5 : ctx.rirTarget;
		const n = Math.max(1, (reps + rirTrue) / decay);
		const sdN2 = PRIOR.sdCount ** 2 + (known ? PRIOR.sdRirReported : PRIOR.sdRirUnknown) ** 2;
		let z: number;
		let varZ: number;
		if (this.mode === 'loaded') {
			z = Math.log(set.load ?? 1) + Math.log(1 + (n - 1) / this.k);
			varZ = sdN2 / (this.k + n - 1) ** 2 + (PRIOR.misPerRep * (n - 1)) ** 2;
		} else {
			z = Math.log(n);
			varZ = sdN2 / (n * n) + (PRIOR.misPerRep * 2) ** 2;
		}
		if (channel === 'voice_announced') varZ *= PRIOR.announcedFactor;
		return { z, varZ, n };
	}

	/**
	 * Updates the state with the sets of one session.
	 * - informative set (declared reserve, or failure before the target): point measurement;
	 * - "target reached, reserve unknown" and "4+": lower bound only, censored update (ADF).
	 */
	updateSession(sets: readonly ModelSet[], ctx: SessionCtx, tWeeks: number): SessionUpdate {
		this.predict(tWeeks);
		const shift = ctx.fatigueShift ?? 0;
		const RIR_MAX = RIR_FOUR_PLUS;
		const isCensored = (st: ModelSet): boolean =>
			(st.rir != null && st.rir >= RIR_MAX) ||
			((st.rir === null || st.rir === undefined) && st.target != null && st.reps >= st.target);
		const point = sets.filter((st) => !isCensored(st));
		const cens = sets.filter(isCensored);
		let logLik = 0;
		let innov: number | null = null;
		let raw: number | null = null;
		if (point.length) {
			const obs = point.map((st) =>
				this.observation(st, { ...ctx, failed: st.target != null && st.reps < st.target })
			);
			const wsum = obs.reduce((a, o) => a + 1 / o.varZ, 0);
			const z = obs.reduce((a, o) => a + o.z / o.varZ, 0) / wsum;
			raw = z - this.m[0];
			const r = this.pointUpdate(z, 1 / wsum + PRIOR.sdDay ** 2, shift);
			logLik += r.logLik;
			innov = r.innovation;
		}
		if (cens.length) {
			const lows = cens.map((st) =>
				this.observation(
					{ ...st, rir: st.rir != null && st.rir >= RIR_MAX ? RIR_MAX : 0.5 + (ctx.bias ?? 0) },
					ctx
				)
			);
			const best = lows.reduce((a, o) => (o.z > a.z ? o : a));
			const r = this.censoredUpdate(best.z, best.varZ + PRIOR.sdDay ** 2, shift);
			logLik += r.logLik;
			if (innov === null) innov = r.innovation;
		}
		this.sessions++;
		if (innov !== null && ctx.recordInnovation !== false)
			this.lastZ = [...this.lastZ.slice(-4), innov];
		return { innovation: innov, rawInnovation: raw, logLik };
	}

	private pointUpdate(z: number, R: number, shift: number) {
		const S = this.P[0][0] + R;
		const y = z - (this.m[0] - shift);
		const K0 = this.P[0][0] / S;
		const K1 = this.P[1][0] / S;
		const P = this.P;
		this.m = [this.m[0] + K0 * y, this.m[1] + K1 * y];
		const p00 = P[0][0] - K0 * P[0][0];
		const p01 = P[0][1] - K0 * P[0][1];
		const p11 = P[1][1] - K1 * P[0][1];
		this.P = [
			[p00, p01],
			[p01, p11]
		];
		return {
			innovation: y / Math.sqrt(S),
			logLik: -0.5 * (Math.log(2 * Math.PI * S) + (y * y) / S)
		};
	}

	/** s + noise >= zLow */
	private censoredUpdate(zLow: number, R: number, shift: number) {
		const S = this.P[0][0] + R;
		const sq = Math.sqrt(S);
		const alpha = (this.m[0] - shift - zLow) / sq;
		const cdf = Math.max(1e-12, Phi(alpha));
		const lam = Math.exp(-0.5 * alpha * alpha) / Math.sqrt(2 * Math.PI) / cdf;
		const P = this.P;
		const g0 = P[0][0] / sq;
		const g1 = P[1][0] / sq;
		const shrink = lam * (lam + alpha);
		this.m = [this.m[0] + g0 * lam, this.m[1] + g1 * lam];
		const p00 = P[0][0] - g0 * g0 * shrink;
		const p01 = P[0][1] - g0 * g1 * shrink;
		const p11 = P[1][1] - g1 * g1 * shrink;
		this.P = [
			[p00, p01],
			[p01, p11]
		];
		return { innovation: alpha > 0 ? 0 : alpha, logLik: Math.log(cdf) };
	}

	sdLevel(): number {
		return Math.sqrt(this.P[0][0] + PRIOR.sdDay ** 2);
	}

	/** Median reps to failure for a load and a set rank factor. */
	predictFailureReps(load: number, decay = 1): number {
		return this.mode === 'loaded'
			? repsAtFailure(this.m[0], load, this.k) * decay
			: Math.exp(this.m[0]) * decay;
	}

	/** P(reps to failure >= nNeeded) for a load. */
	probAtLeast(nNeeded: number, load: number, decay = 1): number {
		const target = nNeeded / decay;
		const sNeed =
			this.mode === 'loaded'
				? Math.log(load) + Math.log(1 + (target - 1) / this.k)
				: Math.log(target);
		return 1 - Phi((sNeed - this.m[0]) / this.sdLevel());
	}

	/** Confidence on 5 levels from the relative uncertainty (spec 03). */
	confidence(): 1 | 2 | 3 | 4 | 5 {
		const sd = Math.sqrt(this.P[0][0]);
		return sd > 0.1 ? 1 : sd > 0.07 ? 2 : sd > 0.05 ? 3 : sd > 0.03 ? 4 : 5;
	}

	/** Readable strength (kg or reps) with an 80 % interval, and weekly change. */
	estimate(): { value: number; low: number; high: number; weeklyChange: number } {
		const sd = Math.sqrt(this.P[0][0]);
		const z = 1.2816;
		return {
			value: Math.exp(this.m[0]),
			low: Math.exp(this.m[0] - z * sd),
			high: Math.exp(this.m[0] + z * sd),
			weeklyChange: Math.exp(this.m[1]) - 1
		};
	}

	/** Plateau: slope probably null over at least 3 sessions. */
	plateau(): boolean {
		return this.sessions >= 3 && Phi((0.002 - this.m[1]) / Math.sqrt(this.P[1][1])) >= 0.8;
	}

	/** Performance drop: two standardised innovations <= -2 in a row. */
	drop(): boolean {
		const z = this.lastZ;
		return z.length >= 2 && z[z.length - 1] <= -2 && z[z.length - 2] <= -2;
	}

	/** Response (spec 03): the slope and its uncertainty, read as progress / stable / decline. */
	trend(): 'progress' | 'stable' | 'decline' {
		if (this.sessions < 3) return 'stable';
		const sd = Math.sqrt(this.P[1][1]);
		if (Phi((this.m[1] - 0.002) / sd) >= 0.8) return 'progress';
		if (Phi((-0.005 - this.m[1]) / sd) >= 0.8) return 'decline';
		return 'stable';
	}
}

/* ---------- Conjugate Bayesian regression (known noise) ---------- */
export class BayesLinear {
	mu: number[];
	S: number[][];
	sdObs: number;
	n = 0;
	constructor(mean: readonly number[], sd: readonly number[], sdObs: number) {
		this.mu = [...mean];
		this.S = mean.map((_, i) => mean.map((_, j) => (i === j ? sd[i] ** 2 : 0)));
		this.sdObs = sdObs;
	}
	update(x: readonly number[], y: number): void {
		const d = this.mu.length;
		const Sx = this.S.map((r) => r.reduce((a, v, j) => a + v * x[j], 0));
		const s = x.reduce((a, v, i) => a + v * Sx[i], 0) + this.sdObs ** 2;
		const e = y - x.reduce((a, v, i) => a + v * this.mu[i], 0);
		for (let i = 0; i < d; i++) this.mu[i] += (Sx[i] * e) / s;
		for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) this.S[i][j] -= (Sx[i] * Sx[j]) / s;
		this.n++;
	}
}

/** Fatigue between sets: log n_j - log n_{j-1} = -delta + beta * log(rest / 120 s). */
export class IntraSessionDecay {
	reg: BayesLinear;
	constructor() {
		const p = PRIOR.decay;
		this.reg = new BayesLinear([p.delta, p.beta], [p.sdDelta, p.sdBeta], p.sdObs);
	}
	observe(nPrev: number, nCur: number, restSec: number): void {
		if (nPrev > 0 && nCur > 0)
			this.reg.update([-1, Math.log(restSec / 120)], Math.log(nCur / nPrev));
	}
	/** Multiplicative factor on reps to failure for set j (0 = first). */
	factor(j: number, restSec = 120): number {
		const [d, b] = this.reg.mu;
		return Math.exp(j * (-d + b * Math.log(restSec / 120)));
	}
	/** Shortest rest (30-240 s) for which the loss per set stays under dropMax. */
	usefulRest(dropMax = 0.05): number {
		const [d, b] = this.reg.mu;
		if (b <= 0.005) return 180;
		return Math.round(Math.min(240, Math.max(30, 120 * Math.exp((d - dropMax) / b))));
	}
	/** True once the rest effect has been learned beyond its prior. */
	restLearned(): boolean {
		return this.reg.S[1][1] < 0.02 ** 2;
	}
}

const BIAS_CLIP = 3;
const BIAS_MAX = 2;

/** Reserve bias (declared - actual), one scalar for the user. */
export class RirBias {
	reg: BayesLinear;
	constructor() {
		const p = PRIOR.bias;
		this.reg = new BayesLinear([p.mean], [p.sd], p.sdObs);
	}
	/**
	 * Learns only when the model is sure enough (avoids circular learning). Each observation is clipped to
	 * +-3 reps and the value to +-2 reps, so that one off day cannot run the bias away (not in the reference,
	 * which never reaches these bounds on its bench).
	 */
	observe(rirReported: number, rirImplied: number, confidence: number): void {
		if (confidence >= 3)
			this.reg.update([1], Math.max(-BIAS_CLIP, Math.min(BIAS_CLIP, rirReported - rirImplied)));
	}
	get value(): number {
		return Math.max(-BIAS_MAX, Math.min(BIAS_MAX, this.reg.mu[0]));
	}
}

/** Time constant of the muscle fatigue, hours (24 for small muscles to 72 for large ones). */
export const TAU_HOURS: Record<Muscle, number> = {
	chest: 48,
	back: 48,
	shoulders: 48,
	biceps: 36,
	triceps: 36,
	quads: 72,
	glutes_hams: 72,
	core: 24
};

/** Muscle fatigue between sessions (impulse response) and its learned effect on performance. */
export class MuscleFatigue {
	private byMuscle = new Map<Muscle, { tHours: number; hardSets: number }[]>();
	reg: BayesLinear;
	constructor() {
		const p = PRIOR.gamma;
		this.reg = new BayesLinear([p.mean], [p.sd], p.sdObs);
	}
	add(tHours: number, muscle: Muscle, hardSets: number): void {
		let list = this.byMuscle.get(muscle);
		if (!list) this.byMuscle.set(muscle, (list = []));
		let i = list.length;
		while (i > 0 && list[i - 1].tHours > tHours) i--;
		list.splice(i, 0, { tHours, hardSets });
	}
	/** Residual load of the muscle at tHours (earlier events only). */
	load(tHours: number, muscle: Muscle): number {
		const list = this.byMuscle.get(muscle);
		if (!list) return 0;
		const tau = TAU_HOURS[muscle];
		let sum = 0;
		for (let i = list.length - 1; i >= 0; i--) {
			const e = list[i];
			if (e.tHours >= tHours) continue;
			const age = tHours - e.tHours;
			if (age > 14 * tau) break;
			sum += e.hardSets * Math.exp(-age / tau);
		}
		return sum;
	}
	/** Expected performance loss (log): gamma * residual load. */
	shift(tHours: number, muscle: Muscle): number {
		return Math.max(0, this.reg.mu[0]) * this.load(tHours, muscle);
	}
	/** Learns gamma from the raw innovation of a session. */
	learn(tHours: number, muscle: Muscle, rawInnovation: number): void {
		const f = this.load(tHours, muscle);
		if (f > 0.5) this.reg.update([-f], rawInnovation);
	}
	/** Displayed level: 0 ready (< 1 %), 1 recovering (1-3 %), 2 tired (> 3 %), and the hour it is ready again. */
	level(
		tHours: number,
		muscle: Muscle
	): { level: 0 | 1 | 2; expectedLoss: number; readyAtHours: number } {
		const loss = this.shift(tHours, muscle);
		const lvl = loss < 0.01 ? 0 : loss <= 0.03 ? 1 : 2;
		let h = tHours;
		while (this.shift(h, muscle) >= 0.01 && h < tHours + 240) h += 1;
		return { level: lvl, expectedLoss: loss, readyAtHours: h };
	}
}

/** Tolerance to progression: Beta on "increase accepted". */
export class Acceptance {
	a = 2;
	b = 1;
	observe(accepted: boolean): void {
		if (accepted) this.a++;
		else this.b++;
	}
	get mean(): number {
		return this.a / (this.a + this.b);
	}
	/** Step multiplier: 1, then 0.5 once the mean drops under 0.4 (about 3 refusals, spec 03). */
	get stepFactor(): number {
		return this.mean < 0.4 ? 0.5 : 1;
	}
}

/** Transfer of the prior to a variant or a replacement: mean shifted by the difficulty ratio, uncertainty widened. */
export function transferPrior(
	from: StrengthFilter,
	difficultyRatio: number,
	extraSd = 0.15
): StrengthFilter {
	const f = from.clone();
	f.m = [from.m[0] - Math.log(difficultyRatio), 0];
	f.P = [
		[from.P[0][0] + extraSd ** 2, 0],
		[0, PRIOR.sdV0 ** 2]
	];
	f.sessions = 0;
	f.lastZ = [];
	return f;
}

/**
 * Empirical fit of k (endurance), on a deterministic grid. Disabled in v1 (FEATURES.fitK):
 * without reps spread of at least minSpread, the prior is kept.
 */
export function fitK(
	history: readonly { sets: readonly ModelSet[]; ctx: SessionCtx; tWeeks: number }[],
	makeFilter: (k: number) => StrengthFilter,
	minSpread = 6
): number {
	const ns = history.flatMap((h) => h.sets.map((st) => st.reps + (st.rir ?? 0)));
	if (ns.length === 0 || Math.max(...ns) - Math.min(...ns) < minSpread) return PRIOR.k;
	let best: { k: number; ll: number } | null = null;
	for (const k of PRIOR.kGrid) {
		const f = makeFilter(k);
		let ll = -0.5 * ((Math.log(k) - Math.log(PRIOR.k)) / 0.25) ** 2;
		for (const h of history) ll += f.updateSession(h.sets, h.ctx, h.tWeeks).logLik;
		if (!best || ll > best.ll) best = { k, ll };
	}
	return best ? best.k : PRIOR.k;
}

/** Session duration (S03): smoothed set duration and actual rest, per exercise. */
export class DurationModel {
	private set = new Map<string, number>();
	private rest = new Map<string, number>();
	transition = 60;
	static ewma(prev: number | undefined, x: number, a = 0.3): number {
		return prev == null ? x : prev + a * (x - prev);
	}
	observe(ex: string, setSec: number, restSec?: number | null): void {
		this.set.set(ex, DurationModel.ewma(this.set.get(ex), setSec));
		if (restSec != null) this.rest.set(ex, DurationModel.ewma(this.rest.get(ex), restSec));
	}
	estimate(plan: readonly { ex: string; sets: number; defaultRest: number }[]): number {
		return plan.reduce(
			(a, p) =>
				a +
				p.sets * (this.set.get(p.ex) ?? 40) +
				(p.sets - 1) * (this.rest.get(p.ex) ?? p.defaultRest) +
				this.transition,
			0
		);
	}
}
