import type { Load } from '../../domain';
import type { Env } from '../env';
import { clamp } from '../util';
import { idxOf, modalLoad } from './ladder-utils';
import type { Target } from './types';

/**
 * Spec guards, applied last on every target: realizable load, at most one equipment
 * step up per session, no rise after a failure, no load rise at the maximum.
 */
export function applyGuards(env: Env, t: Target): Target {
	const ex = t.exercise;
	let out = t;
	const loads = env.port.achievableLoads(ex);
	if (ex.mode === 'load_reps' && loads.length) {
		let idx = idxOf(loads, t.load, env.kg);
		const sessions = env.j.exSessions(ex.id);
		const last = sessions[sessions.length - 1];
		if (last) {
			const lastLoad: Load = modalLoad(last, env.kg);
			const lastIdx = idxOf(loads, lastLoad, env.kg);
			const failed = last.sets.some((s) => (s.result.reps ?? 0) < (s.planned?.repsMin ?? 0));
			if (idx > lastIdx + 1) idx = lastIdx + 1;
			if (failed && idx > lastIdx) idx = lastIdx;
			if (env.port.isAtMax(ex, lastLoad)) idx = Math.min(idx, lastIdx);
		}
		const load = loads[idx];
		if (JSON.stringify(load) !== JSON.stringify(t.load)) {
			out = {
				...out,
				load,
				value: out.field === 'load' ? load : out.value,
				atMax: env.port.isAtMax(ex, load)
			};
		}
	}
	if (out.plannedReps !== null) {
		const planned = clamp(Math.round(out.plannedReps), 1, 60);
		const min = Math.min(out.repsMin ?? planned, planned);
		const max = Math.max(out.repsMax ?? planned, planned);
		out = { ...out, plannedReps: planned, repsMin: min, repsMax: max };
		if (out.field === 'reps') out = { ...out, value: planned };
	}
	if (out.holdS !== null) {
		const hold = clamp(Math.round(out.holdS), 5, 120);
		out = { ...out, holdS: hold, value: out.field === 'hold' ? hold : out.value };
	}
	if (out.rirTarget < 1) out = { ...out, rirTarget: 1 };
	return out;
}
