import type {
	Exercise,
	ExplanationDatum,
	Load,
	ProgressionRung,
	Readiness,
	Tempo
} from '../../domain';
import { FREE_TEMPO } from '../../domain';
import { estimateHold, VARIANT_FACTOR } from '../estimators/capacity';
import { P_STAR, transferPrior, type StrengthFilter } from '../estimators/model';
import { weeksOf } from '../estimators/replay';
import { type Env, type RepRange, isBodyweightEx } from '../env';
import { confidenceOf, datumOfSession, fmtLoad } from '../explain';
import type { ExSession } from '../journal';
import { ZONE_LABEL } from '../zones';
import { clamp, round } from '../util';
import { decideBodyweight, decideLoaded, repsForLoad } from './probability';
import { LADDER, idxOf, modalLoad, rungOf, statsOf, topOfRung } from './ladder-utils';
import type { Seed, Target } from './types';

const NO_LOAD: Load = { kind: 'none' };
const RUNG_TEXT: Record<ProgressionRung, string> = {
	load: 'charge',
	reps: 'reps',
	tempo: 'tempo',
	pause: 'pause',
	variant: 'variante',
	unilateral: 'un côté'
};

function weeklyText(change: number): string {
	const pct = Math.round(Math.abs(change) * 100);
	return `${change < 0 ? 'en baisse' : 'en hausse'} d’environ ${pct}\u00a0% par semaine`;
}
const LADDER_TEMPO: Record<string, Tempo> = {
	reps: FREE_TEMPO,
	tempo: { eccentricS: 3, pauseS: 0 },
	pause: { eccentricS: 3, pauseS: 1 },
	unilateral: { eccentricS: 4, pauseS: 2 }
};

interface Base {
	env: Env;
	ex: Exercise;
	sessions: ExSession[];
	range: RepRange;
	rir: number;
	readiness: Readiness | null;
}

/** Model state of an exercise, moved to now, or null without usable history. */
function filterNow(env: Env, ex: Exercise): StrengthFilter | null {
	const m = env.models().byEx.get(ex.id);
	if (!m) return null;
	const f = m.filter.clone();
	f.predict(weeksOf(env.now));
	return f;
}

/**
 * Starting point for another exercise: the prior is transferred with the difficulty ratio (1 / factor) and a
 * wider uncertainty, so the prudence comes from the quantile p* rather than from a fixed 10 % cut.
 */
export function seedFrom(env: Env, ex: Exercise, factor: number): Seed | null {
	const sessions = env.j.exSessions(ex.id);
	if (!sessions.length) return null;
	if (ex.mode === 'isometric') {
		const h = estimateHold(sessions);
		return h ? { holdS: h.holdS, loadKind: ex.loadKind, from: ex.name, factor } : null;
	}
	const f = filterNow(env, ex);
	if (!f) return null;
	if (ex.mode === 'bodyweight_reps') {
		const g = transferPrior(f, 1 / (VARIANT_FACTOR * factor));
		return {
			capacityReps: Math.exp(f.m[0]),
			filter: g,
			loadKind: ex.loadKind,
			from: ex.name,
			factor
		};
	}
	return {
		e1rm: Math.exp(f.m[0]),
		filter: transferPrior(f, 1 / factor),
		loadKind: ex.loadKind,
		unilateral: ex.unilateral,
		pattern: ex.pattern,
		from: ex.name,
		factor
	};
}

function datas(env: Env, ex: Exercise, sessions: ExSession[], extra: ExplanationDatum[] = []) {
	const iso = ex.mode === 'isometric';
	const out = sessions.slice(-2).map((s) => datumOfSession(s, iso));
	return [...out, ...extra];
}

/** Confidence on 5 levels: the uncertainty of the filter, else the session count. */
function modelConfidence(env: Env, ex: Exercise, sessions: ExSession[]): 1 | 2 | 3 | 4 | 5 {
	const m = env.models().byEx.get(ex.id);
	return m ? m.filter.confidence() : confidenceOf(sessions.length, null);
}

function blank(
	b: Base,
	partial: Partial<Target> & Pick<Target, 'reasonKey' | 'field' | 'value'>
): Target {
	const { env, ex, sessions, rir } = b;
	const last = sessions[sessions.length - 1];
	return {
		exercise: ex,
		load: NO_LOAD,
		repsMin: null,
		repsMax: null,
		plannedReps: null,
		holdS: null,
		tempo: FREE_TEMPO,
		rirTarget: rir,
		rung: 'load',
		previous: null,
		params: {},
		data: datas(env, ex, sessions),
		confidence: modelConfidence(env, ex, sessions),
		source: 'coach',
		quiet: false,
		lastLoad: last ? modalLoad(last, env.kg) : null,
		lastFailed: last ? statsOf(last, b.range).anyFailed : false,
		atMax: false,
		...partial
	};
}

const GOAL_LABEL = { strength: 'force', hypertrophy: 'muscle', fitness: 'forme' } as const;

function calibData(env: Env, label: string): ExplanationDatum[] {
	return [
		{ label: 'Historique', value: 'Aucune séance', note: null },
		{ label: 'Profil', value: label, note: `objectif ${GOAL_LABEL[env.profile.goal]}` }
	];
}

/** Starting load of an exercise: from a transferred model state, or prudent by profile. */
function startLoad(b: Base, seed: Seed | null): { load: Load; seeded: boolean; reps?: number[] } {
	const { env, ex, range, rir } = b;
	const loads = env.port.achievableLoads(ex);
	if (ex.loadKind === 'bodyweight' || ex.loadKind === 'bodyweight_plus')
		return { load: loads[0], seeded: false };
	const ratio = seed ? loadRatioBetween(seed, ex) : null;
	if (seed?.filter && ratio !== null) {
		const from = ratio === 1 ? seed.filter : transferPrior(seed.filter, 1 / ratio);
		const d = decideLoaded(from, {
			loads: loads.map((l) => env.kg(l)),
			lastLoad: null,
			lastFailed: false,
			lo: range.min,
			hi: range.max,
			rirTarget: rir,
			sets: 3,
			rest: ex.defaultRestS,
			pStar: env.pStar()
		});
		return { load: loads[d.index], seeded: true, reps: d.repsBySet };
	}
	const iso = ex.pattern === 'isolation';
	const frac =
		{ beginner: iso ? 0.12 : 0.2, intermediate: iso ? 0.2 : 0.3, advanced: iso ? 0.3 : 0.4 }[
			env.experience
		] ?? 0.2;
	// The share of the range depends on the plates owned: a big stock must not mean a heavy start.
	const capKg = START_CAP_KG[iso ? 'isolation' : 'compound'][env.experience] * perHand(ex);
	const idx = Math.min(Math.floor(frac * (loads.length - 1)), idxOfKg(loads, capKg, env));
	return { load: loads[idx], seeded: false };
}

/** Most kg per hand proposed on a first try, without any history. */
const START_CAP_KG = {
	isolation: { beginner: 5, intermediate: 8, advanced: 12 },
	compound: { beginner: 10, intermediate: 16, advanced: 24 }
} as const;

/** Load of one exercise unit counted in "one hand" loads: a bar is held by two. */
function perHand(ex: Pick<Exercise, 'loadKind' | 'unilateral'>): number {
	if (ex.loadKind === 'barbell') return 2;
	return ex.loadKind === 'dumbbell_pair' || ex.unilateral ? 1 : 1.5;
}

const FREE_WEIGHTS: ReadonlySet<string> = new Set([
	'dumbbell_pair',
	'dumbbell_single',
	'kettlebell',
	'barbell'
]);

/**
 * How a strength measured with one implement reads with another one (both hands on a bar, one hand
 * on a dumbbell), kept 10 % under. An isolation exercise started from a compound one gets half of
 * it; never more the other way round. Null when the two cannot be compared.
 */
function loadRatioBetween(seed: Seed, ex: Exercise): number | null {
	const pattern =
		seed.pattern && seed.pattern !== 'isolation' && ex.pattern === 'isolation' ? 0.5 : 1;
	if (seed.loadKind === ex.loadKind && (seed.unilateral ?? ex.unilateral) === ex.unilateral)
		return pattern;
	if (!FREE_WEIGHTS.has(seed.loadKind) || !FREE_WEIGHTS.has(ex.loadKind)) return null;
	const from = perHand({ loadKind: seed.loadKind, unilateral: seed.unilateral ?? false });
	return 0.9 * pattern * (perHand(ex) / from);
}

function idxOfKg(loads: readonly Load[], kg: number, env: Env): number {
	let idx = 0;
	for (let i = 0; i < loads.length; i++) if (env.kg(loads[i]) <= kg + 1e-9) idx = i;
	return idx;
}

export function coldTarget(b: Base, seed: Seed | null = null): Target {
	const { env, ex, range } = b;
	if (ex.mode === 'isometric') {
		const base = { beginner: 20, intermediate: 30, advanced: 40 }[env.experience];
		const hold = seed?.holdS ? clamp(Math.round((seed.holdS * seed.factor) / 5) * 5, 10, 60) : base;
		return blank(b, {
			field: 'hold',
			value: hold,
			holdS: hold,
			rung: 'reps',
			reasonKey: 'hold.cold',
			params: { hold },
			data: calibData(env, ex.name),
			confidence: 1
		});
	}
	if (isBodyweightEx(ex)) {
		const bump = env.experience === 'beginner' ? 0 : 2;
		let reps = Math.min(range.max, range.min + bump);
		if (seed?.filter)
			reps = decideBodyweight(seed.filter, {
				lo: range.min,
				hi: range.max,
				rirTarget: b.rir,
				sets: 3,
				pStar: env.pStar()
			}).reps;
		return blank(b, {
			field: 'reps',
			value: reps,
			repsMin: Math.min(range.min, reps),
			repsMax: range.cap,
			plannedReps: reps,
			rung: 'reps',
			reasonKey: 'reps.cold',
			params: { reps },
			data: calibData(env, ex.name),
			confidence: 1
		});
	}
	const { load, seeded, reps: seedReps } = startLoad(b, seed);
	const reps = seedReps ? seedReps[0] : Math.min(range.max, range.min + 1);
	return blank(b, {
		field: 'load',
		value: load,
		load,
		repsMin: range.min,
		repsMax: range.max,
		plannedReps: reps,
		repsBySet: seedReps,
		rung: 'load',
		reasonKey: seeded ? 'load.cold.seed' : 'load.cold',
		params: { load: fmtLoad(load), from: seed?.from ?? '' },
		data: calibData(env, ex.name),
		confidence: 1,
		atMax: env.port.isAtMax(ex, load)
	});
}

function returnTarget(b: Base, t: Target, days: number): Target {
	const { env, ex, range } = b;
	const d = Math.round(days);
	if (ex.mode === 'isometric') {
		const hold = Math.max(10, Math.round(((t.holdS ?? 20) * 0.9) / 5) * 5);
		return {
			...t,
			holdS: hold,
			value: hold,
			field: 'hold',
			reasonKey: 'hold.return',
			params: { days: d, hold }
		};
	}
	if (isBodyweightEx(ex)) {
		const reps = Math.max(1, Math.floor((t.plannedReps ?? range.min) * 0.9));
		return {
			...t,
			plannedReps: reps,
			repsMin: Math.min(t.repsMin ?? reps, reps),
			value: reps,
			field: 'reps',
			tempo: FREE_TEMPO,
			rung: 'reps',
			reasonKey: 'reps.return',
			params: { days: d, reps }
		};
	}
	const loads = env.port.achievableLoads(ex);
	const ref = env.kg(t.lastLoad ?? t.load);
	let idx = idxOfKg(loads, ref * 0.9, env);
	// Loads far apart: a drop of more than 20 % is no gentle return, the low reps are enough.
	const top = idxOfKg(loads, ref, env);
	while (idx < top && env.kg(loads[idx]) < ref * 0.8) idx++;
	const load = loads[idx];
	return {
		...t,
		load,
		field: 'load',
		value: load,
		plannedReps: range.min + 1,
		repsBySet: undefined,
		repsMin: range.min,
		repsMax: range.max,
		tempo: FREE_TEMPO,
		rung: 'load',
		reasonKey: 'load.return',
		params: { days: d, load: fmtLoad(load) },
		atMax: env.port.isAtMax(ex, load)
	};
}

export function targetFor(
	env: Env,
	ex: Exercise,
	readiness: Readiness | null,
	seed: Seed | null = null
): Target {
	const sessions = env.j.exSessions(ex.id);
	const range = env.rangeFor(ex);
	const rir = env.rirTarget(ex, readiness);
	const b: Base = { env, ex, sessions, range, rir, readiness };

	let t: Target;
	if (!sessions.length) t = coldTarget(b, seed);
	else if (env.locked(ex.id) || env.settings.coach.autonomy === 'logbook') t = lockedTarget(b);
	else {
		t =
			ex.mode === 'isometric'
				? holdTarget(b)
				: isBodyweightEx(ex)
					? bodyweightTarget(b)
					: loadedTarget(b);
		if (env.returning && env.gapDays !== null) t = returnTarget(b, t, env.gapDays);
	}
	if (!t.quiet && sessions.length) t = withCaution(b, t);
	if (env.settings.coach.autonomy === 'logbook') t = { ...t, quiet: true };
	if (
		readiness === 'tired' &&
		t.plannedReps !== null &&
		t.rung !== 'load' &&
		t.plannedReps > (t.repsMin ?? 1)
	)
		t = { ...t, plannedReps: Math.max(t.repsMin ?? 1, t.plannedReps - 1) };
	return t;
}

function lockedTarget(b: Base): Target {
	const { env, ex, sessions, range } = b;
	const last = sessions[sessions.length - 1];
	const st = statsOf(last, range);
	const load = modalLoad(last, env.kg);
	const holds = last.sets.map((s) => s.result.holdS ?? 0);
	return blank(b, {
		field: ex.mode === 'isometric' ? 'hold' : ex.mode === 'load_reps' ? 'load' : 'reps',
		value: ex.mode === 'isometric' ? Math.max(...holds) : load,
		load,
		repsMin: ex.mode === 'isometric' ? null : st.plannedMin,
		repsMax: ex.mode === 'isometric' ? null : st.plannedMax,
		plannedReps: ex.mode === 'isometric' ? null : st.minReps || st.plannedMin,
		holdS: ex.mode === 'isometric' ? Math.min(...holds) : null,
		tempo: last.sets[0].result.tempo,
		rung: last.rung ?? 'load',
		reasonKey: 'load.locked',
		source: 'last_time',
		quiet: true
	});
}

function withCaution(b: Base, t: Target): Target {
	const { env, ex } = b;
	const c = env.cautionFor(ex);
	if (!c) return t;
	const zone = ZONE_LABEL[c.zone];
	if (ex.mode === 'isometric') {
		const hold = Math.max(10, Math.floor(((t.holdS ?? 20) * 0.75) / 5) * 5);
		return {
			...t,
			holdS: hold,
			value: hold,
			field: 'hold',
			reasonKey: 'hold.caution',
			params: { zone, hold }
		};
	}
	if (isBodyweightEx(ex)) {
		const easier = env.port.nextEasier(ex);
		if (easier && env.port.feasible(easier)) {
			const reps = Math.min(b.range.max, b.range.min + 2);
			return {
				...t,
				exercise: easier,
				plannedReps: reps,
				repsMin: Math.min(b.range.min, reps),
				value: easier.id,
				previous: ex.id,
				field: 'variant',
				tempo: FREE_TEMPO,
				rung: 'reps',
				reasonKey: 'reps.caution',
				params: { zone, reps }
			};
		}
		const reps = Math.max(3, Math.floor((t.plannedReps ?? b.range.min) * 0.75));
		return {
			...t,
			plannedReps: reps,
			repsMin: Math.min(t.repsMin ?? reps, reps),
			value: reps,
			field: 'reps',
			reasonKey: 'reps.caution',
			params: { zone, reps }
		};
	}
	const loads = env.port.achievableLoads(ex);
	const ref = Math.min(
		idxOf(loads, t.load, env.kg),
		t.lastLoad ? idxOf(loads, t.lastLoad, env.kg) : Infinity
	);
	const idx = Math.max(0, ref - 1);
	const load = loads[idx];
	return {
		...t,
		load,
		field: 'load',
		value: load,
		previous: t.lastLoad,
		plannedReps: b.range.min + 1,
		repsBySet: undefined,
		repsMin: b.range.min,
		repsMax: b.range.max,
		tempo: t.tempo,
		rung: 'load',
		reasonKey: 'load.caution',
		params: { zone, load: fmtLoad(load) },
		atMax: env.port.isAtMax(ex, load)
	};
}

function holdTarget(b: Base): Target {
	const { env, ex, sessions } = b;
	const last = sessions[sessions.length - 1];
	const holds = last.sets.map((s) => s.result.holdS ?? 0);
	const planned = last.sets[0].planned?.holdS ?? Math.min(...holds);
	const allMet = holds.every((h) => h >= planned);
	const common = { field: 'hold' as const, previous: planned, rung: 'reps' as ProgressionRung };
	if (allMet) {
		const next = planned + 5;
		if (next > 60) {
			const harder = env.port.nextHarder(ex);
			if (harder && env.port.feasible(harder)) {
				const seed = seedFrom(env, ex, 0.5);
				const t = coldTarget({ ...b, ex: harder, sessions: env.j.exSessions(harder.id) }, seed);
				return {
					...t,
					field: 'variant',
					value: harder.id,
					previous: ex.id,
					rung: 'variant',
					reasonKey: 'hold.variant',
					params: { variant: harder.name, hold: t.holdS ?? 0 },
					data: datas(env, ex, sessions),
					confidence: confidenceOf(sessions.length, null)
				};
			}
			return blank(b, {
				...common,
				value: 60,
				holdS: 60,
				reasonKey: 'hold.max',
				params: { hold: 60 }
			});
		}
		return blank(b, {
			...common,
			value: next,
			holdS: next,
			reasonKey: 'hold.up',
			params: { hold: next }
		});
	}
	const hold = Math.max(10, Math.floor(Math.min(...holds) / 5) * 5);
	const short = Math.min(...holds) < planned;
	return blank(b, {
		...common,
		value: short ? hold : planned,
		holdS: short ? hold : planned,
		reasonKey: short ? 'hold.after_failure' : 'hold.hold',
		params: { hold: short ? hold : planned }
	});
}

function bodyweightTarget(b: Base): Target {
	const { sessions, range } = b;
	const last = sessions[sessions.length - 1];
	const st = statsOf(last, range);
	const eff: RepRange = { ...range, min: Math.min(range.min, st.plannedMin) };
	return ladderTarget({ ...b, range: eff }, NO_LOAD, true);
}

function loadedTarget(b: Base): Target {
	const { env, ex, sessions, range } = b;
	const model = env.models().byEx.get(ex.id);
	if (!model || model.mode !== 'loaded') return rulesLoadedTarget(b);
	const loads = env.port.achievableLoads(ex);
	const last = sessions[sessions.length - 1];
	const lastLoad = modalLoad(last, env.kg);
	const idx = idxOf(loads, lastLoad, env.kg);
	const cur = loads[idx];
	const st = statsOf(last, range);
	const atMax = env.port.isAtMax(ex, lastLoad);
	const mk = (t: Partial<Target> & Pick<Target, 'reasonKey' | 'field' | 'value'>) =>
		blank(b, {
			load: cur,
			repsMin: range.min,
			repsMax: range.max,
			atMax,
			previous: lastLoad,
			...t
		});
	if (atMax) return ladderTarget(b, cur, false);

	const f = model.filter.clone();
	f.predict(weeksOf(env.now));
	const kgs = loads.map((l) => env.kg(l));
	const halved = env.stepHalved(ex.id);
	const pStar = halved ? Math.max(env.pStar(), P_STAR.prudente) : env.pStar();
	const opts = {
		loads: kgs,
		lastLoad: kgs[idx],
		lastFailed: st.anyFailed,
		lo: range.min,
		hi: range.max,
		rirTarget: b.rir,
		sets: clamp(last.sets.length, 2, 5),
		decay: model.decay,
		rest: ex.defaultRestS,
		pStar
	};
	const dl = env.deload();
	const freeze =
		dl.active ||
		dl.signal === 'overload' ||
		(env.loadRatio().level === 'high' && env.j.sessions.size > 4);
	const free = decideLoaded(f, opts);
	const rising = free.index > idx;
	const recent = sessions.slice(-2);
	const okUp =
		recent.length === 2 &&
		recent.every(
			(s) =>
				idxOf(loads, modalLoad(s, env.kg), env.kg) === idx &&
				statsOf(s, range).top &&
				!statsOf(s, range).anyFailed
		);
	const tenths = Math.round(10 * free.prob);
	const evidence: ExplanationDatum = {
		label: 'Force estimée',
		value: `${fmtLoad({ kind: 'implement', kg: round(free.terms.e1rm, 1), count: 1 })}, ${weeklyText(free.terms.weeklyChange)}`,
		note: null
	};
	const withEvidence = (t: Target): Target => ({ ...t, data: [...t.data, evidence] });
	/** Value only: a weekly rise next to an easier target reads as the opposite of the decision. */
	const withLevel = (t: Target): Target => ({
		...t,
		data: [...t.data, { ...evidence, value: evidence.value.split(', ')[0] }]
	});

	if (rising && (freeze || (halved && !okUp))) {
		const hold = decideLoaded(f, { ...opts, capIdx: idx });
		return withEvidence(
			mk({
				field: 'reps',
				value: hold.reps,
				plannedReps: hold.reps,
				repsBySet: hold.repsBySet,
				reasonKey: freeze ? 'load.freeze' : 'load.step_halved',
				params: { load: fmtLoad(cur), to: fmtLoad(loads[free.index]) }
			})
		);
	}
	if (rising) {
		const next = loads[free.index];
		const ratio = (env.kg(next) - env.kg(cur)) / Math.max(env.kg(cur), 1e-9);
		if (ratio > 0.25 && st.plannedMax < range.cap) {
			const hold = decideLoaded(f, { ...opts, capIdx: idx, hi: range.cap });
			const reps = Math.min(range.cap, Math.max(hold.reps, st.minReps + 1));
			return withEvidence(
				mk({
					field: 'reps',
					value: reps,
					plannedReps: reps,
					repsMax: range.cap,
					rung: 'reps',
					reasonKey: 'load.big_step',
					params: { max: range.cap, load: fmtLoad(cur) }
				})
			);
		}
		return withEvidence(
			mk({
				field: 'load',
				value: next,
				load: next,
				plannedReps: free.reps,
				repsBySet: free.repsBySet,
				reasonKey: 'load.up',
				params: { from: fmtLoad(cur), to: fmtLoad(next), tenths, reps: range.min },
				atMax: env.port.isAtMax(ex, next)
			})
		);
	}
	if (free.index < idx && !st.anyFailed && !dl.active) {
		// The load was held: keep it and ask for fewer reps, so that the reserve comes back.
		const repsBySet = repsForLoad(f, kgs[idx], opts);
		return withLevel(
			mk({
				field: 'reps',
				value: repsBySet[0],
				plannedReps: repsBySet[0],
				repsBySet,
				reasonKey: 'load.ease',
				params: { load: fmtLoad(cur), reps: repsBySet[0], rir: b.rir }
			})
		);
	}
	if (free.index < idx) {
		const load = loads[free.index];
		const lower = mk({
			field: 'load',
			value: load,
			load,
			plannedReps: free.reps,
			repsBySet: free.repsBySet,
			reasonKey: st.anyFailed ? 'load.down' : 'load.lower',
			params: {
				load: fmtLoad(load),
				from: fmtLoad(cur),
				to: fmtLoad(load),
				reps: range.min,
				rir: b.rir
			},
			atMax: env.port.isAtMax(ex, load)
		});
		if (st.anyFailed) return withEvidence(lower);
		return withLevel(lower);
	}
	return withEvidence(
		mk({
			field: 'reps',
			value: free.reps,
			plannedReps: free.reps,
			repsBySet: free.repsBySet,
			repsMax: range.max,
			reasonKey: st.anyFailed ? 'load.after_failure' : 'load.hold',
			params: { load: fmtLoad(cur), reps: free.reps, tenths }
		})
	);
}

/** Rule-based fallback (double progression), used only when the journal gave the model nothing usable. */
function rulesLoadedTarget(b: Base): Target {
	const { env, ex, sessions, range } = b;
	const loads = env.port.achievableLoads(ex);
	const last = sessions[sessions.length - 1];
	const lastLoad = modalLoad(last, env.kg);
	const idx = idxOf(loads, lastLoad, env.kg);
	const cur = loads[idx];
	const st = statsOf(last, range);
	const atMax = env.port.isAtMax(ex, lastLoad);
	const mk = (t: Partial<Target> & Pick<Target, 'reasonKey' | 'field' | 'value'>) =>
		blank(b, {
			load: cur,
			repsMin: range.min,
			repsMax: range.max,
			atMax,
			previous: lastLoad,
			...t
		});

	if (atMax) return ladderTarget(b, cur, false);

	if (st.anyFailed) {
		if (st.severe && idx > 0) {
			const load = loads[idx - 1];
			return mk({
				field: 'load',
				value: load,
				load,
				plannedReps: range.min,
				reasonKey: 'load.down',
				params: { load: fmtLoad(load) },
				atMax: env.port.isAtMax(ex, load)
			});
		}
		return mk({
			field: 'reps',
			value: range.min,
			plannedReps: range.min,
			reasonKey: 'load.after_failure',
			params: { load: fmtLoad(cur), reps: range.min }
		});
	}

	const halved = env.stepHalved(ex.id);
	const need = env.settings.coach.progression === 'cautious' || halved ? 2 : 1;
	const recent = sessions.slice(-need);
	const okUp =
		recent.length === need &&
		recent.every(
			(s) =>
				idxOf(loads, modalLoad(s, env.kg), env.kg) === idx &&
				statsOf(s, range).top &&
				!statsOf(s, range).anyFailed
		);
	const dl = env.deload();
	const freeze =
		dl.active ||
		dl.signal === 'overload' ||
		(env.loadRatio().level === 'high' && env.j.sessions.size > 4);

	if (st.top && !freeze) {
		const next = loads[idx + 1];
		if (okUp && next) {
			const ratio = (env.kg(next) - env.kg(cur)) / Math.max(env.kg(cur), 1e-9);
			if (ratio > 0.25 && st.plannedMax < range.cap) {
				const reps = Math.min(range.cap, st.minReps + 1);
				return mk({
					field: 'reps',
					value: reps,
					plannedReps: reps,
					repsMax: range.cap,
					rung: 'reps',
					reasonKey: 'load.big_step',
					params: { max: range.cap, load: fmtLoad(cur) }
				});
			}
			return mk({
				field: 'load',
				value: next,
				load: next,
				plannedReps: range.min,
				reasonKey: 'load.up',
				params: { from: fmtLoad(cur), to: fmtLoad(next) },
				atMax: env.port.isAtMax(ex, next)
			});
		}
		if (next && halved && !okUp)
			return mk({
				field: 'reps',
				value: st.plannedMax,
				plannedReps: st.plannedMax,
				reasonKey: 'load.step_halved',
				params: { to: fmtLoad(next) }
			});
	}
	if (st.top && freeze)
		return mk({
			field: 'reps',
			value: st.plannedMax,
			plannedReps: st.plannedMax,
			reasonKey: 'load.freeze',
			params: { load: fmtLoad(cur) }
		});

	const reps = clamp(st.minReps + 1, range.min, Math.max(range.max, st.plannedMax));
	return mk({
		field: 'reps',
		value: reps,
		plannedReps: reps,
		repsMax: Math.max(range.max, st.plannedMax),
		rung: st.plannedMax > range.max ? 'reps' : 'load',
		reasonKey: 'load.hold',
		params: { load: fmtLoad(cur), reps }
	});
}

/** The ladder used when the load cannot increase (capped load or bodyweight). */
export function ladderTarget(b: Base, load: Load, bodyweight: boolean): Target {
	const { env, ex, sessions, range } = b;
	const last = sessions[sessions.length - 1];
	const prev = sessions[sessions.length - 2];
	const atMax = (l: Load) => bodyweight || env.port.isAtMax(ex, l);
	const curRung: ProgressionRung = rungOf(last, atMax, env.kg) ?? 'reps';
	const prevRung = prev ? rungOf(prev, atMax, env.kg) : null;
	const st = statsOf(last, range);
	// The top of the range counts when the model says it holds at p* (observed top without a model).
	const mm = env.models().byEx.get(ex.id);
	const topOf = (se: ExSession) =>
		mm
			? (mm.hits.find((h) => h.sessionId === se.sessionId)?.hit ?? false)
			: topOfRung(se, curRung, range);
	const advance =
		!st.anyFailed &&
		prevRung === curRung &&
		rungOf(last, atMax, env.kg) === curRung &&
		topOf(last) &&
		topOf(prev);

	let rung: ProgressionRung = curRung;
	let variant: Exercise | undefined;
	if (advance) {
		const i = LADDER.indexOf(curRung);
		let next = LADDER[Math.min(i + 1, LADDER.length - 1)];
		if (next === 'variant') {
			const h = env.port.nextHarder(ex);
			if (h && env.port.feasible(h)) variant = h;
			else next = 'unilateral';
		}
		rung = next;
	}
	const key = (r: string) => `${bodyweight ? 'bw' : 'load.capped'}.${r}`;
	const lastDatum = datas(env, ex, sessions, [
		{ label: 'Progression par', value: RUNG_TEXT[rung], note: null }
	]);
	const common = {
		load,
		previous: load,
		atMax: true,
		params: { ex: ex.name, load: bodyweight ? 'poids du corps' : fmtLoad(load), max: range.cap },
		data: lastDatum
	};

	if (rung === 'variant' && variant) {
		const own = env.j.exSessions(variant.id).length > 0;
		const t = own
			? targetFor(env, variant, b.readiness)
			: coldTarget({ ...b, ex: variant, sessions: [] }, seedFrom(env, ex, 1));
		return {
			...t,
			field: 'variant',
			value: variant.id,
			previous: ex.id,
			rung: own ? t.rung : 'variant',
			reasonKey: key('variant'),
			params: { ...common.params, variant: variant.name },
			data: lastDatum,
			confidence: confidenceOf(sessions.length, null)
		};
	}

	const tempo = LADDER_TEMPO[rung] ?? FREE_TEMPO;
	const rungMax = rung === 'reps' ? range.cap : range.max;
	const rungMin = rung === 'reps' ? range.min : Math.min(range.min, st.plannedMin);
	let reps: number;
	let repsBySet: number[] | undefined;
	if (advance && rung !== 'reps') reps = rungMin;
	else if (mm && mm.mode === (bodyweight ? 'bodyweight' : 'loaded')) {
		const f = mm.filter.clone();
		f.predict(weeksOf(env.now));
		const o = {
			lo: rungMin,
			hi: rungMax,
			rirTarget: b.rir,
			sets: clamp(last.sets.length, 2, 5),
			decay: mm.decay,
			rest: ex.defaultRestS
		};
		repsBySet = bodyweight
			? decideBodyweight(f, { ...o, pStar: env.pStar() }).repsBySet
			: repsForLoad(f, env.kg(load), o);
		reps = repsBySet[0];
		if (st.anyFailed) {
			reps = Math.max(rungMin, Math.min(reps, st.minReps, rungMax));
			repsBySet = repsBySet.map((r) => Math.min(r, reps));
		}
	} else if (st.anyFailed) reps = Math.max(rungMin, Math.min(st.minReps, rungMax));
	else reps = clamp(st.minReps + 1, rungMin, rungMax);
	const top = curRung === 'unilateral' && rung === 'unilateral';
	const field = rung === 'reps' ? 'reps' : 'tempo';
	return blank(b, {
		...common,
		field,
		value: field === 'reps' ? reps : tempo,
		plannedReps: reps,
		repsBySet,
		repsMin: rungMin,
		repsMax: rungMax,
		tempo,
		rung: rung === 'reps' ? 'reps' : rung,
		reasonKey: top && !advance ? key('top') : key(rung),
		previous: field === 'reps' ? st.minReps : last.sets[0].result.tempo,
		params: { ...common.params, max: rungMax }
	});
}
