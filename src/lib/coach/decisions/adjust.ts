import type { ExplanationDatum, Load, SetAdjustment, Tempo } from '../../domain';
import { FREE_TEMPO } from '../../domain';
import { confidenceOf, fmtLoad, fmtSets } from '../explain';
import { estimateStrength, loadForReps, setE1rm } from '../estimators/strength';
import { type Env, isBodyweightEx } from '../env';
import { clamp } from '../util';
import { idxOf, modalLoad, statsOf } from './ladder-utils';
import { makeSuggestion, type SuggestionInput } from './suggest';

/** In-session correction of the sets still to do after a logged set. */
export function adjustAfterSet(env: Env, sessionId: string, setEventId: string): SetAdjustment[] {
	if (env.settings.coach.autonomy === 'logbook') return [];
	const s = env.j.setById.get(setEventId);
	if (!s || s.sessionId !== sessionId) return [];
	const ex = env.port.byId(s.exerciseId);
	if (!ex || env.locked(ex.id)) return [];
	const meta = env.j.sessions.get(sessionId);
	const block = meta?.blocks.get(s.blockId);
	const done = new Set(
		env.j.sets
			.filter((x) => x.sessionId === sessionId && x.blockId === s.blockId)
			.map((x) => x.setIndex)
	);
	const remaining = (block?.sets ?? []).filter((p) => p.index > s.setIndex && !done.has(p.index));
	const range = env.rangeFor(ex);
	const plannedMin = s.planned?.repsMin ?? range.min;
	const plannedMax = s.planned?.repsMax ?? range.max;
	const reps = s.result.reps ?? 0;
	const rirTarget = s.planned?.rirTarget ?? env.rirTarget(ex, meta?.readiness ?? null);
	const sessions = env.j.exSessions(ex.id);
	const rirNote = s.result.rir === null ? null : `rés. ${s.result.rir}`;
	const here: ExplanationDatum = {
		label: `Série ${s.setIndex + 1}`,
		value:
			ex.mode === 'isometric'
				? fmtSets(s.result.load, [s.result.holdS], 's')
				: fmtSets(s.result.load, [s.result.reps]),
		note: rirNote
	};
	const target: ExplanationDatum = {
		label: 'Cible',
		value:
			ex.mode === 'isometric' ? `${s.planned?.holdS ?? '–'} s` : `${plannedMin}–${plannedMax} reps`,
		note: `rés. ${rirTarget}`
	};
	const conf = confidenceOf(sessions.length, null);
	const base = { exerciseId: ex.id, sessionId, data: [here, target], confidence: conf };
	const out: SuggestionInput[] = [];

	if (ex.mode === 'isometric') {
		const planned = s.planned?.holdS ?? null;
		const hold = s.result.holdS ?? 0;
		if (planned !== null && hold < planned) {
			const next = Math.max(5, Math.floor(hold / 5) * 5);
			out.push({
				...base,
				field: 'hold',
				value: next,
				previous: planned,
				reasonKey: 'adjust.hold',
				params: { hold: next },
				rung: null
			});
		}
	} else if (isBodyweightEx(ex)) {
		if (reps < plannedMin)
			out.push({
				...base,
				field: 'reps',
				value: Math.max(1, reps),
				previous: s.planned?.plannedReps ?? null,
				reasonKey: 'adjust.failure.reps',
				params: { reps: Math.max(1, reps) },
				rung: null
			});
		else if (reps >= plannedMax + 3 && s.result.tempo.eccentricS < 3)
			out.push({
				...base,
				field: 'tempo',
				value: { eccentricS: 3, pauseS: 0 } satisfies Tempo,
				previous: s.result.tempo,
				reasonKey: 'adjust.exceed.capped',
				params: {},
				rung: 'tempo'
			});
	} else {
		const loads = env.port.achievableLoads(ex);
		const idx = idxOf(loads, s.result.load, env.kg);
		const cur = loads[idx];
		const prev = sessions.filter((x) => x.sessionId !== sessionId).pop();
		const plannedIdx = block?.sets.length ? idxOf(loads, block.sets[0].load, env.kg) : idx;
		const prevIdx = prev ? idxOf(loads, modalLoad(prev, env.kg), env.kg) : plannedIdx;
		const prevFailed = prev ? statsOf(prev, range).anyFailed : false;
		// One equipment step up per session at most, and none after a failure.
		const canRaise = plannedIdx <= prevIdx && !prevFailed;
		const sug = (
			field: 'load',
			load: Load,
			key: string,
			params: Record<string, string | number>
		): SuggestionInput => ({
			...base,
			field,
			value: load,
			previous: cur,
			reasonKey: key,
			params,
			rung: 'load'
		});
		if (reps < plannedMin) {
			if (idx > 0) {
				const l = loads[idx - 1];
				out.push(sug('load', l, 'adjust.failure', { load: fmtLoad(l) }));
			} else
				out.push({
					...base,
					field: 'reps',
					value: Math.max(1, reps),
					previous: s.planned?.plannedReps ?? null,
					reasonKey: 'adjust.failure.reps',
					params: { reps: Math.max(1, reps) },
					rung: null
				});
		} else if (reps >= plannedMax + 3) {
			if (canRaise && idx + 1 < loads.length && !env.port.isAtMax(ex, s.result.load)) {
				const l = loads[idx + 1];
				out.push(sug('load', l, 'adjust.exceed', { load: fmtLoad(l) }));
			} else if (s.result.tempo.eccentricS < 3)
				out.push({
					...base,
					field: 'tempo',
					value: { eccentricS: 3, pauseS: 0 } satisfies Tempo,
					previous: s.result.tempo ?? FREE_TEMPO,
					reasonKey: env.port.isAtMax(ex, s.result.load)
						? 'adjust.exceed.capped'
						: 'adjust.exceed.tempo',
					params: {},
					rung: 'tempo'
				});
		} else if (env.settings.coach.loadStrategy === 'variable' && s.result.rir !== null) {
			const e1 =
				setE1rm(s, env.kg(s.result.load), env.bias) ??
				estimateStrength(sessions, env.kg, env.bias)?.e1rm ??
				null;
			if (e1) {
				const want = loadForReps(e1, s.planned?.plannedReps ?? reps, rirTarget);
				let j = idx;
				for (let i = 0; i < loads.length; i++) if (env.kg(loads[i]) <= want + 1e-9) j = i;
				j = clamp(j, idx - 1, canRaise ? idx + 1 : idx);
				if (j !== idx) {
					const l = loads[j];
					out.push(
						sug('load', l, 'adjust.variable', {
							rir: s.result.rir,
							target: rirTarget,
							load: fmtLoad(l)
						})
					);
				}
			}
		}
	}

	const adjustments: SetAdjustment[] = [];
	for (const input of out)
		for (const p of remaining)
			adjustments.push({
				blockId: s.blockId,
				setIndex: p.index,
				suggestion: makeSuggestion(input)
			});

	if (
		meta?.readiness === 'fresh' &&
		block &&
		s.setIndex === block.sets.length - 1 &&
		ex.mode !== 'isometric' &&
		reps > plannedMax
	)
		adjustments.push({
			blockId: s.blockId,
			setIndex: s.setIndex + 1,
			suggestion: makeSuggestion({
				...base,
				field: 'sets',
				value: block.sets.length + 1,
				previous: block.sets.length,
				reasonKey: 'adjust.bonus',
				params: {},
				rung: null
			})
		});
	return adjustments;
}
