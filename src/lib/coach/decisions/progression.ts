import type {
	Exercise,
	ExplanationDatum,
	Load,
	ProgressionRung,
	Readiness,
	Tempo
} from '../../domain';
import { FREE_TEMPO } from '../../domain';
import { estimateCapacity, estimateHold, VARIANT_FACTOR } from '../estimators/capacity';
import { estimateStrength, loadForReps } from '../estimators/strength';
import { type Env, type RepRange, isBodyweightEx } from '../env';
import { confidenceOf, datumOfSession, fmtLoad } from '../explain';
import type { ExSession } from '../journal';
import { ZONE_LABEL } from '../zones';
import { clamp } from '../util';
import { LADDER, idxOf, modalLoad, rungOf, statsOf, topOfRung } from './ladder-utils';
import type { Seed, Target } from './types';

const NO_LOAD: Load = { kind: 'none' };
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

export function seedFrom(env: Env, ex: Exercise, factor: number): Seed | null {
	const sessions = env.j.exSessions(ex.id);
	if (!sessions.length) return null;
	if (ex.mode === 'isometric') {
		const h = estimateHold(sessions);
		return h ? { holdS: h.holdS, loadKind: ex.loadKind, from: ex.name, factor } : null;
	}
	if (ex.mode === 'bodyweight_reps') {
		const c = estimateCapacity(sessions, env.bias);
		return c ? { capacityReps: c.reps, loadKind: ex.loadKind, from: ex.name, factor } : null;
	}
	const s = estimateStrength(sessions, env.kg, env.bias);
	return s ? { e1rm: s.e1rm, loadKind: ex.loadKind, from: ex.name, factor } : null;
}

function datas(env: Env, ex: Exercise, sessions: ExSession[], extra: ExplanationDatum[] = []) {
	const iso = ex.mode === 'isometric';
	const out = sessions.slice(-2).map((s) => datumOfSession(s, iso));
	return [...out, ...extra];
}

function sigmaRel(env: Env, ex: Exercise, sessions: ExSession[]): number | null {
	if (ex.mode !== 'load_reps') return null;
	const s = estimateStrength(sessions, env.kg, env.bias);
	return s ? s.sigma / s.e1rm : null;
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
		confidence: confidenceOf(sessions.length, sigmaRel(env, ex, sessions)),
		source: 'coach',
		quiet: false,
		lastLoad: last ? modalLoad(last, env.kg) : null,
		lastFailed: last ? statsOf(last, b.range).anyFailed : false,
		atMax: false,
		...partial
	};
}

function calibData(env: Env, label: string): ExplanationDatum[] {
	return [
		{ label: 'Historique', value: 'Aucune séance', note: null },
		{ label: 'Profil', value: label, note: env.profile.goal }
	];
}

/** Starting load of an exercise: seeded from another exercise, or prudent by profile. */
function startLoad(b: Base, seed: Seed | null): { load: Load; seeded: boolean } {
	const { env, ex, range, rir } = b;
	const loads = env.port.achievableLoads(ex);
	if (ex.loadKind === 'bodyweight' || ex.loadKind === 'bodyweight_plus')
		return { load: loads[0], seeded: false };
	const reps = range.min + 1;
	if (seed?.e1rm && seed.loadKind === ex.loadKind) {
		const kg = loadForReps(seed.e1rm, reps, rir) * seed.factor;
		return { load: loads[idxOfKg(loads, kg, env)], seeded: true };
	}
	const iso = ex.pattern === 'isolation';
	const frac =
		{ beginner: iso ? 0.12 : 0.2, intermediate: iso ? 0.2 : 0.3, advanced: iso ? 0.3 : 0.4 }[
			env.experience
		] ?? 0.2;
	return { load: loads[Math.floor(frac * (loads.length - 1))], seeded: false };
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
		if (seed?.capacityReps)
			reps = clamp(
				Math.round(seed.capacityReps * VARIANT_FACTOR * seed.factor) - b.rir,
				range.min,
				range.max
			);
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
	const { load, seeded } = startLoad(b, seed);
	const reps = Math.min(range.max, range.min + 1);
	return blank(b, {
		field: 'load',
		value: load,
		load,
		repsMin: range.min,
		repsMax: range.max,
		plannedReps: reps,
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
	const idx = idxOfKg(loads, env.kg(t.lastLoad ?? t.load) * 0.9, env);
	const load = loads[idx];
	return {
		...t,
		load,
		field: 'load',
		value: load,
		plannedReps: range.min + 1,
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
	const advance =
		!st.anyFailed &&
		prevRung === curRung &&
		rungOf(last, atMax, env.kg) === curRung &&
		topOfRung(last, curRung, range) &&
		topOfRung(prev, curRung, range);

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
		{ label: 'Barreau', value: LADDER.indexOf(rung) + 1 + ' / 5', note: rung }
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
			: coldTarget({ ...b, ex: variant, sessions: [] }, seedFrom(env, ex, 0.9));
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
	if (advance && rung !== 'reps') reps = rungMin;
	else if (st.anyFailed) reps = Math.max(rungMin, Math.min(st.minReps, rungMax));
	else reps = clamp(st.minReps + 1, rungMin, rungMax);
	const top = curRung === 'unilateral' && rung === 'unilateral';
	const field = rung === 'reps' ? 'reps' : 'tempo';
	return blank(b, {
		...common,
		field,
		value: field === 'reps' ? reps : tempo,
		plannedReps: reps,
		repsMin: rungMin,
		repsMax: rungMax,
		tempo,
		rung: rung === 'reps' ? 'reps' : rung,
		reasonKey: top && !advance ? key('top') : key(rung),
		previous: field === 'reps' ? st.minReps : last.sets[0].result.tempo,
		params: { ...common.params, max: rungMax }
	});
}
