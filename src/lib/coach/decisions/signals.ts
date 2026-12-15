import type { Suggestion } from '../../domain';
import { type Env, repRange } from '../env';
import { datumOfSession } from '../explain';
import { idxOf, modalLoad } from './ladder-utils';
import { makeSuggestion } from './suggest';
import type { Exercise } from '../../domain';

const SESSIONS_BEFORE_ASKING_AGAIN = 3;

/** Plateau: 3 sessions at the same load and a flat strength estimate -> propose another rep range. */
export function progressionSignals(env: Env, ex: Exercise, sessionId: string): Suggestion | null {
	if (ex.mode !== 'load_reps') return null;
	const ses = env.j.exSessions(ex.id);
	if (ses.length < 4) return null;
	const last3 = ses.slice(-3);
	if (last3.some((s) => s.readiness === 'tired')) return null;
	if (env.cautionFor(ex) || env.deload().active || env.returning) return null;
	const loads = env.port.achievableLoads(ex);
	const lastLoad = modalLoad(last3[2], env.kg);
	if (env.port.isAtMax(ex, lastLoad)) return null;
	const idx = last3.map((s) => idxOf(loads, modalLoad(s, env.kg), env.kg));
	if (!(idx[0] === idx[1] && idx[1] === idx[2])) return null;
	// Plateau: the model's slope is probably null (P >= 0.8), or the estimated level has not risen by more
	// than 1 % over the last 4 sessions and the trend is not "progress" (the slope alone needs ~8 flat weeks).
	const model = env.models().byEx.get(ex.id);
	if (!model) return null;
	const lv = model.levels;
	const stalled =
		lv.length >= 5 &&
		lv[lv.length - 1] - lv[lv.length - 5] <= 0.01 &&
		model.filter.trend() !== 'progress';
	if (!model.filter.plateau() && !stalled) return null;

	const prior = [...env.j.shown.values()]
		.filter((x) => x.suggestion.exerciseId === ex.id && x.suggestion.reasonKey === 'plateau.range')
		.sort((a, b) => b.at - a.at)[0];
	if (prior) {
		const res = env.j.resolved.get(prior.suggestion.id);
		if (res) {
			const since = ses.filter((s) => s.at > res.at).length;
			if (since < SESSIONS_BEFORE_ASKING_AGAIN) return null;
		}
	}
	const base = repRange(env.profile.goal, false);
	const cur = env.rangeFor(ex);
	const shift = env.profile.goal === 'strength' ? 2 : 3;
	const next =
		cur.min > base.min
			? { min: base.min, max: base.max }
			: { min: base.min + shift, max: Math.min(base.max + shift, 25) };
	return makeSuggestion({
		exerciseId: ex.id,
		sessionId,
		field: 'reps',
		value: next,
		previous: { min: cur.min, max: cur.max },
		reasonKey: 'plateau.range',
		params: next,
		data: [
			...last3.map((s) => datumOfSession(s, false)),
			{ label: 'Fourchette actuelle', value: `${cur.min}–${cur.max} reps`, note: null }
		],
		confidence: 3,
		rung: null
	});
}
