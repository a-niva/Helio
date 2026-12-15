// Test bench of the coach model (ml/MODELE.md section 7), ported from ml/sim/simulate.mjs.
// Synthetic users, fixed seeds, no dependency. Coach C uses the TypeScript model of src/lib/coach.

import { decideBodyweight, decideLoaded } from '../../../src/lib/coach/decisions/probability';
import {
	IntraSessionDecay,
	P_STAR,
	RirBias,
	StrengthFilter,
	repsAtFailure,
	transferPrior,
	type ModelSet
} from '../../../src/lib/coach/estimators/model';

const WEEKS = 26;
const PER_WEEK = 3;
const LOADS = Array.from({ length: 12 }, (_, i) => 2 * (i + 1)); // adjustable dumbbells 2 to 24 kg
const LO = 8;
const HI = 12;
const RIR = 2;
const SETS = 3;
const REST = 120;

type Rand = () => number;
function rng(seed: number): Rand {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const gauss = (r: Rand) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const U = (r: Rand, a: number, b: number) => a + (b - a) * r();

interface User {
	r: Rand;
	s: number;
	k: number;
	bias: number;
	report: number;
	delta: number;
	beta: number;
	g: number;
	guess: number;
	cap0: number;
	cap: number;
}

function makeUser(seed: number): User {
	const r = rng(seed);
	return {
		r,
		s: Math.log(U(r, 16, 34)),
		k: U(r, 20, 40),
		bias: U(r, -1, 1.5),
		report: 0.5,
		delta: U(r, 0.03, 0.12),
		beta: U(r, 0.02, 0.06),
		g: U(r, 0.002, 0.006),
		guess: U(r, 0.75, 1.25),
		cap0: U(r, 12, 30),
		cap: 0
	};
}

function sessionDates(): number[] {
	const out: number[] = [];
	for (let w = 0; w < WEEKS; w++) {
		if (w >= 19 && w < 22) continue;
		for (let d = 0; d < PER_WEEK; d++) out.push(w + d / PER_WEEK);
	}
	return out;
}

interface BenchSet extends ModelSet {
	load: number;
	rir: number | null;
	trueRir: number;
	nMax: number;
	rest: number;
	setIndex: number;
	target: number;
}

/** The user aims for the prescribed reps; if he cannot, he goes to failure. */
function perform(
	u: User,
	sDay: number,
	load: number,
	targets: number | number[],
	mode: 'loaded' | 'bodyweight'
): BenchSet[] {
	const sets: BenchSet[] = [];
	for (let j = 0; j < SETS; j++) {
		const target = Array.isArray(targets) ? targets[j] : targets;
		const rest = j === 0 ? REST : U(u.r, 90, 150);
		const fac = Math.exp(j * (-u.delta + u.beta * Math.log(rest / 120)));
		const nMax = (mode === 'loaded' ? repsAtFailure(sDay, load, u.k) : Math.exp(sDay)) * fac;
		const reps = Math.floor(nMax) >= target ? target : Math.max(0, Math.floor(nMax));
		const trueRir = nMax - reps;
		const rir =
			u.r() < u.report
				? Math.max(0, Math.min(4, Math.round(trueRir + u.bias + 0.7 * gauss(u.r))))
				: null;
		sets.push({
			reps,
			load,
			rir,
			trueRir,
			nMax,
			rest,
			setIndex: j,
			channel: 'voice_counted',
			target
		});
	}
	return sets;
}

function adapt(u: User, sets: BenchSet[], week: number, key: 's' | 'cap'): void {
	const stim =
		sets.reduce((a, s) => a + (s.trueRir <= 3 ? 1 : s.trueRir <= 4 ? 0.5 : 0.15), 0) / sets.length;
	const plateau = week >= 12 && week < 16 ? 0 : 1;
	u[key] += u.g * stim * Math.exp(-week / 30) * plateau;
}

/* ---------- Coaches ---------- */
interface Decision {
	load: number;
	reps: number | number[];
}
interface Coach {
	name: string;
	decide(u: User, guessE1rm: number, t: number): Decision;
	predictN(guessE1rm: number, load: number): number;
	learn(sets: BenchSet[], t: number): void;
}

const nearest = (x: number) =>
	LOADS.reduce((b, w) => (Math.abs(w - x) < Math.abs(b - x) ? w : b), LOADS[0]);

function coachBaseline(): Coach {
	let load: number | null = null;
	let failed = false;
	let lastN: number | null = null;
	return {
		name: 'A · double progression',
		decide(_u, guess) {
			if (load === null) load = nearest(guess / (1 + (HI + RIR - 1) / 30));
			return { load, reps: HI };
		},
		predictN(guess) {
			return lastN ?? 1 + 30 * (guess / (load ?? 1) - 1);
		},
		learn(sets) {
			const s0 = sets[0];
			lastN = s0.reps + (s0.rir ?? 0);
			const i = LOADS.indexOf(load as number);
			if (sets.some((s) => s.reps < LO)) {
				load = LOADS[Math.max(0, i - 1)];
				failed = true;
			} else if (sets.every((s) => s.reps >= HI) && !failed)
				load = LOADS[Math.min(LOADS.length - 1, i + 1)];
			else failed = false;
		}
	};
}

interface ModelOpts {
	bias: boolean;
	decay: boolean;
	pStar?: number;
}

export function coachModel(opt: ModelOpts, name: string, trace: string[] = []): Coach {
	let f: StrengthFilter | null = null;
	let last: number | null = null;
	let lastFailed = false;
	const decay = new IntraSessionDecay();
	const bias = new RirBias();
	return {
		name,
		decide(_u, guess, t) {
			if (!f) f = new StrengthFilter({ mode: 'loaded', s0: Math.log(guess) });
			f.predict(t);
			const d = decideLoaded(f, {
				loads: LOADS,
				lastLoad: last,
				lastFailed,
				lo: LO,
				hi: HI,
				rirTarget: RIR,
				sets: SETS,
				decay: opt.decay ? decay : null,
				rest: REST,
				pStar: opt.pStar ?? P_STAR.standard
			});
			trace.push(`${d.load}:${d.repsBySet.join(',')}`);
			return { load: d.load, reps: d.repsBySet };
		},
		predictN(_g, load) {
			return (f as StrengthFilter).predictFailureReps(load);
		},
		learn(sets, t) {
			const flt = f as StrengthFilter;
			const ctx = {
				rirTarget: RIR,
				bias: opt.bias ? bias.value : 0,
				decayFactor: opt.decay ? (j: number) => decay.factor(j, REST) : null
			};
			if (opt.bias)
				for (const s of sets)
					if (s.rir !== null && s.rir < 4)
						bias.observe(
							s.rir,
							flt.predictFailureReps(s.load, decay.factor(s.setIndex, s.rest)) - s.reps,
							flt.confidence()
						);
			flt.updateSession(sets, ctx, t);
			if (opt.decay) {
				for (let j = 1; j < sets.length; j++) {
					const a = sets[j - 1];
					const b = sets[j];
					const na =
						a.rir !== null && a.rir < 4
							? a.reps + a.rir - bias.value
							: a.reps < a.target
								? a.reps + 0.5
								: null;
					const nb = b.rir !== null && b.rir < 4 ? b.reps + b.rir - bias.value : null;
					if (na && nb) decay.observe(na, nb, b.rest);
				}
			}
			last = sets[0].load;
			lastFailed = sets.some((s) => s.reps < LO);
		}
	};
}

/* ---------- Simulation ---------- */
export interface LoadedResult {
	coach: string;
	inTarget: number;
	early: number;
	late: number;
	fail: number;
	easy: number;
	easyNotMax: number;
	mae: number;
	gain: number;
	changes: number;
	/** Safety invariants, counted on the decisions of the coach. */
	unachievable: number;
	stepUps: number;
	upAfterFailure: number;
}

export function runLoaded(N: number, makeCoach: () => Coach): LoadedResult {
	const m = {
		notMax: 0,
		easyNotMax: 0,
		sets: 0,
		inTarget: 0,
		fail: 0,
		easy: 0,
		mae: 0,
		maeN: 0,
		gain: 0,
		changes: 0,
		early: { sets: 0, inTarget: 0 },
		late: { sets: 0, inTarget: 0 },
		unachievable: 0,
		stepUps: 0,
		upAfterFailure: 0
	};
	for (let id = 0; id < N; id++) {
		const u = makeUser(1000 + id);
		const c = makeCoach();
		const s0 = u.s;
		let prevLoad: number | null = null;
		let prevT: number | null = null;
		let prevFailed = false;
		const guess = Math.exp(u.s) * u.guess;
		sessionDates().forEach((t, idx) => {
			const week = Math.floor(t);
			if (prevT !== null && t - prevT > 1) u.s -= 0.01 * (t - prevT - 1);
			prevT = t;
			const sDay = u.s + 0.03 * gauss(u.r);
			const d = c.decide(u, guess, t);
			if (!LOADS.includes(d.load)) m.unachievable++;
			if (prevLoad !== null) {
				if (d.load !== prevLoad) m.changes++;
				if (LOADS.indexOf(d.load) - LOADS.indexOf(prevLoad) > 1) m.stepUps++;
				if (prevFailed && d.load > prevLoad) m.upAfterFailure++;
			}
			prevLoad = d.load;
			const pred = c.predictN(guess, d.load);
			const sets = perform(u, sDay, d.load, d.reps, 'loaded');
			m.mae += Math.abs(pred - sets[0].nMax);
			m.maeN++;
			for (const s of sets) {
				const ok = s.reps >= LO && s.reps <= HI && Math.abs(s.trueRir - RIR) <= 1;
				m.sets++;
				if (ok) m.inTarget++;
				if (s.reps < LO) m.fail++;
				if (s.trueRir >= RIR + 2) m.easy++;
				if (s.load < LOADS[LOADS.length - 1]) {
					m.notMax++;
					if (s.trueRir >= RIR + 2) m.easyNotMax++;
				}
				const bucket = idx < 9 ? m.early : idx >= 60 ? m.late : null;
				if (bucket) {
					bucket.sets++;
					if (ok) bucket.inTarget++;
				}
			}
			prevFailed = sets.some((s) => s.reps < LO);
			c.learn(sets, t);
			adapt(u, sets, week, 's');
		});
		m.gain += Math.exp(u.s - s0) - 1;
	}
	return {
		coach: makeCoach().name,
		inTarget: m.inTarget / m.sets,
		early: m.early.inTarget / m.early.sets,
		late: m.late.inTarget / m.late.sets,
		fail: m.fail / m.sets,
		easy: m.easy / m.sets,
		easyNotMax: m.easyNotMax / m.notMax,
		mae: m.mae / m.maeN,
		gain: m.gain / N,
		changes: m.changes / (m.maeN / N) / N,
		unachievable: m.unachievable,
		stepUps: m.stepUps,
		upAfterFailure: m.upAfterFailure
	};
}

export interface BodyweightResult {
	coach: string;
	inTarget: number;
	fail: number;
	easy: number;
}

export function runBodyweight(N: number, useModel: boolean): BodyweightResult {
	const m = { sets: 0, inTarget: 0, fail: 0, easy: 0 };
	const bw = { lo: 10, hi: 15, rirTarget: RIR, sets: SETS, pStar: P_STAR.standard };
	for (let id = 0; id < N; id++) {
		const u = makeUser(5000 + id);
		u.cap = Math.log(u.cap0);
		let prevT: number | null = null;
		let f = useModel
			? new StrengthFilter({ mode: 'bodyweight', s0: Math.log(u.cap0 * u.guess) })
			: null;
		let target = Math.round(u.cap0 * u.guess * 0.7);
		let hitHi = 0;
		for (const t of sessionDates()) {
			if (prevT !== null && t - prevT > 1) u.cap -= 0.01 * (t - prevT - 1);
			prevT = t;
			const week = Math.floor(t);
			const sDay = u.cap + 0.03 * gauss(u.r);
			let reps: number | number[];
			if (f) {
				f.predict(t);
				const d = decideBodyweight(f, bw);
				reps = d.repsBySet;
				if (d.ladder && f.sessions >= 2) hitHi++;
				else hitHi = 0;
				if (hitHi >= 2) {
					u.cap -= Math.log(1.3);
					f = transferPrior(f, 1.3);
					hitHi = 0;
					f.predict(t);
					reps = decideBodyweight(f, bw).repsBySet;
				}
			} else reps = Math.max(10, Math.min(15, target));
			const sets = perform(u, sDay, 1, reps, 'bodyweight');
			for (const s of sets) {
				m.sets++;
				if (s.reps >= 10 && s.reps <= 15 && Math.abs(s.trueRir - RIR) <= 1) m.inTarget++;
				if (s.reps < 10) m.fail++;
				if (s.trueRir >= RIR + 2) m.easy++;
			}
			if (f) f.updateSession(sets, { rirTarget: RIR, bias: 0 }, t);
			else {
				if (sets.every((s) => s.reps >= 15)) hitHi++;
				else hitHi = 0;
				if (hitHi >= 2) {
					u.cap -= Math.log(1.3);
					target = 10;
					hitHi = 0;
				} else if (sets.every((s) => s.reps >= target)) target++;
				else if (sets.some((s) => s.reps < 10)) target = Math.max(10, target - 1);
			}
			adapt(u, sets, week, 'cap');
		}
	}
	return {
		coach: useModel ? 'C · modèle v3 retenu' : 'A · double progression',
		inTarget: m.inTarget / m.sets,
		fail: m.fail / m.sets,
		easy: m.easy / m.sets
	};
}

export const coachA = coachBaseline;
export const coachC = (trace?: string[]) =>
	coachModel({ bias: true, decay: true }, 'C · modèle v3 retenu', trace);
