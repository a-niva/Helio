// Rebuilds the model state (ml/MODELE.md section 6) by replaying the journal: one strength filter and one
// intra-session decay per exercise, one reserve bias and one muscle-fatigue state for the user.
// Deterministic: events are taken in chronological order, ties broken by session then exercise id.

import type { Load, Muscle } from '../../domain';
import { RIR_FOUR_PLUS } from '../../domain/ext-l5';
import type { EffSet, ExSession, Journal } from '../journal';
import type { CatalogPort } from '../ports';
import { DAY_MS, HOUR_MS } from '../util';
import {
	Acceptance,
	IntraSessionDecay,
	MuscleFatigue,
	RirBias,
	StrengthFilter,
	type FilterMode,
	type ModelSet
} from './model';

const WEEK_MS = 7 * DAY_MS;
const CAUTION_DAYS = 14;
/** Extra uncertainty (log) when the movement changes (tempo, pause, unilateral). */
const RUNG_WIDEN_SD = 0.12;

export interface SessionHit {
	sessionId: string;
	/** The top of the planned range held at the planned reserve with probability >= p*. */
	hit: boolean;
}

export interface ExModel {
	mode: FilterMode;
	filter: StrengthFilter;
	decay: IntraSessionDecay;
	hits: SessionHit[];
	/** Log-strength after each session, chronological. */
	levels: number[];
	sessions: number;
	lastAt: number;
}

export interface Models {
	byEx: Map<string, ExModel>;
	bias: RirBias;
	fatigue: MuscleFatigue;
	acceptance: Map<string, Acceptance>;
}

export const weeksOf = (at: number): number => at / WEEK_MS;

function modeOf(mode: string): FilterMode | null {
	return mode === 'load_reps' ? 'loaded' : mode === 'bodyweight_reps' ? 'bodyweight' : null;
}

/** Model view of the sets of one exercise session (null when nothing usable). */
export function modelSets(
	ses: ExSession,
	mode: FilterMode,
	kg: (s: EffSet) => number,
	restBefore: (s: EffSet, prev: EffSet | null) => number | undefined
): ModelSet[] {
	const out: ModelSet[] = [];
	let prev: EffSet | null = null;
	for (const s of ses.sets) {
		const reps = s.result.reps;
		const load = kg(s);
		if (reps !== null && (mode !== 'loaded' || load > 0)) {
			out.push({
				reps,
				load,
				rir: s.result.rir,
				target: s.planned?.plannedReps ?? s.planned?.repsMin ?? null,
				setIndex: s.setIndex,
				rest: restBefore(s, prev),
				channel: s.channel
			});
		}
		prev = s;
	}
	return out;
}

export function replayModels(j: Journal, port: CatalogPort, pStar: number): Models {
	const bias = new RirBias();
	const fatigue = new MuscleFatigue();
	const byEx = new Map<string, ExModel>();
	const restAfter = new Map<string, number>();
	for (const r of j.rests)
		if (!r.skipped && r.actualS > 0 && r.actualS <= 600)
			restAfter.set(r.afterSetEventId, r.actualS);

	const ids: string[] = [];
	for (const s of j.sets) if (!ids.includes(s.exerciseId)) ids.push(s.exerciseId);
	const all: { exId: string; ses: ExSession }[] = [];
	for (const exId of ids) for (const ses of j.exSessions(exId)) all.push({ exId, ses });
	all.sort(
		(a, b) =>
			a.ses.at - b.ses.at ||
			(a.ses.sessionId < b.ses.sessionId ? -1 : a.ses.sessionId > b.ses.sessionId ? 1 : 0) ||
			(a.exId < b.exId ? -1 : a.exId > b.exId ? 1 : 0)
	);

	const prevRung = new Map<string, string | null>();
	for (const { exId, ses } of all) {
		const ex = port.byId(exId);
		if (!ex) continue;
		// Muscle fatigue events (only earlier events weigh on a query, so adding them first is safe).
		for (const s of ses.sets) {
			const hard = s.result.rir == null || s.result.rir <= 3 ? 1 : 0.5;
			for (const mu of ex.primary) fatigue.add(s.at / HOUR_MS, mu, hard);
			for (const mu of ex.secondary) fatigue.add(s.at / HOUR_MS, mu, 0.5 * hard);
		}
		const mode = modeOf(ex.mode);
		if (!mode) continue;
		const sets = modelSets(
			ses,
			mode,
			(s) => port.loadKg(s.result.load),
			(_s, prev) => (prev ? restAfter.get(prev.eventId) : undefined)
		);
		if (!sets.length) continue;
		const first = ses.sets[0];
		const rirTarget = first.planned?.rirTarget ?? 2;
		const t = weeksOf(ses.at);
		let m = byEx.get(exId);
		if (!m) {
			const probe = new StrengthFilter({ mode, s0: 0 });
			const zs = sets.map(
				(st) =>
					probe.observation(st, {
						rirTarget,
						failed: st.target != null && st.reps < st.target
					}).z
			);
			const s0 = zs.reduce((a, z) => a + z, 0) / zs.length;
			m = {
				mode,
				filter: new StrengthFilter({ mode, s0 }),
				decay: new IntraSessionDecay(),
				hits: [],
				levels: [],
				sessions: 0,
				lastAt: ses.at
			};
			byEx.set(exId, m);
		}
		const f = m.filter;
		f.predict(t);
		const rung = ses.rung ?? 'load';
		const before = prevRung.get(exId);
		if (
			before !== undefined &&
			before !== null &&
			before !== rung &&
			(isHard(rung) || isHard(before))
		)
			f.widen(RUNG_WIDEN_SD);
		prevRung.set(exId, rung);

		const tHours = ses.at / HOUR_MS;
		const muscles = ex.primary;
		const shift = muscles.reduce((a, mu) => Math.max(a, fatigue.shift(tHours, mu)), 0);
		const decay = m.decay;
		// Reserve bias: declared reserve against what the model implied before this session.
		for (const st of sets) {
			if (st.rir != null && st.rir < RIR_FOUR_PLUS)
				bias.observe(
					st.rir,
					f.predictFailureReps(st.load ?? 1, decay.factor(st.setIndex ?? 0, st.rest)) - st.reps,
					f.confidence()
				);
		}
		const cautioned = j.cautions.some(
			(c) => ses.at >= c.at && ses.at - c.at < CAUTION_DAYS * DAY_MS
		);
		const upd = f.updateSession(
			sets,
			{
				rirTarget,
				bias: bias.value,
				decayFactor: (k, rest) => decay.factor(k, rest),
				fatigueShift: shift,
				recordInnovation: ses.readiness !== 'tired' && !cautioned
			},
			t
		);
		if (upd.rawInnovation !== null) {
			let best: Muscle | null = null;
			let bestLoad = 0;
			for (const mu of muscles) {
				const l = fatigue.load(tHours, mu);
				if (l > bestLoad) {
					bestLoad = l;
					best = mu;
				}
			}
			if (best) fatigue.learn(tHours, best, upd.rawInnovation);
		}
		// Fatigue between sets, from consecutive sets with a known reserve or a failure.
		for (let k = 1; k < sets.length; k++) {
			const a = sets[k - 1];
			const b = sets[k];
			const na =
				a.rir != null && a.rir < RIR_FOUR_PLUS
					? a.reps + a.rir - bias.value
					: a.target != null && a.reps < a.target
						? a.reps + 0.5
						: null;
			const nb = b.rir != null && b.rir < RIR_FOUR_PLUS ? b.reps + b.rir - bias.value : null;
			if (na && nb) decay.observe(na, nb, b.rest ?? 120);
		}
		// Readiness of the ladder: the top of the planned range holds at p*.
		const hi = first.planned?.repsMax;
		let hit = false;
		if (hi != null) {
			const d = decay.factor(Math.max(0, sets.length - 1), 120);
			hit = f.probAtLeast(hi + rirTarget, mode === 'loaded' ? (sets[0].load ?? 1) : 1, d) >= pStar;
		}
		m.hits.push({ sessionId: ses.sessionId, hit });
		m.levels.push(f.m[0]);
		m.sessions++;
		m.lastAt = ses.at;
	}

	const acceptance = new Map<string, Acceptance>();
	const ups = [...j.shown.values()]
		.filter(({ suggestion: s }) => {
			if (s.field !== 'load' || !s.exerciseId) return false;
			const a = s.value as Load | null;
			const b = s.previous as Load | null;
			return !!a && !!b && port.loadKg(a) > port.loadKg(b);
		})
		.sort((a, b) => a.at - b.at || (a.suggestion.id < b.suggestion.id ? -1 : 1));
	for (const { suggestion: s } of ups) {
		const r = j.resolved.get(s.id);
		if (!r) continue;
		let acc = acceptance.get(s.exerciseId as string);
		if (!acc) acceptance.set(s.exerciseId as string, (acc = new Acceptance()));
		acc.observe(r.outcome !== 'refused');
	}
	return { byEx, bias, fatigue, acceptance };
}

function isHard(rung: string): boolean {
	return rung === 'tempo' || rung === 'pause' || rung === 'unilateral';
}
