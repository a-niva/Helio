import { describe, expect, it } from 'vitest';
import { createCoachEngine } from '../../../src/lib/coach/engine';
import { createEnv } from '../../../src/lib/coach/env';
import { estimateStrength, loadForReps, setE1rm } from '../../../src/lib/coach/estimators/strength';
import { estimateCapacity } from '../../../src/lib/coach/estimators/capacity';
import { estimateResponse } from '../../../src/lib/coach/estimators/response';
import { muscleFatigue, recoveryLevels } from '../../../src/lib/coach/estimators/fatigue';
import { loadRatio } from '../../../src/lib/coach/estimators/load-ratio';
import { buildJournal, type EffSet } from '../../../src/lib/coach/journal';
import { createSimplePort } from '../../../src/lib/coach/simple-catalog';
import { confidenceOf, fmtDate, fmtSets, render, TEMPLATES } from '../../../src/lib/coach/explain';
import { wordCount, hash } from '../../../src/lib/coach/util';
import {
	DEFAULT_SETTINGS,
	type CoachContext,
	type HelioEvent,
	type Load,
	type SetResult
} from '../../../src/lib/domain';
import { CATALOG, equipmentWith } from './fixtures';

const T0 = Date.UTC(2026, 0, 5, 18);
const DAY = 86_400_000;
const eq = equipmentWith(24);
const port = createSimplePort(CATALOG, eq);
const engine = createCoachEngine();
const dumbbell = (kg: number): Load => ({ kind: 'implement', kg, count: 1 });

let n = 0;
function setEv(
	at: number,
	sessionId: string,
	exerciseId: string,
	setIndex: number,
	over: Partial<SetResult>,
	channel: 'tap' | 'voice_counted' | 'voice_announced' = 'tap'
): HelioEvent {
	return {
		id: `e${++n}`,
		at,
		v: 1,
		type: 'SetLogged',
		payload: {
			sessionId,
			blockId: `${sessionId}-b-${exerciseId}`,
			exerciseId,
			setIndex,
			result: {
				mode: 'load_reps',
				load: { kind: 'none' },
				reps: 10,
				holdS: null,
				rir: 2,
				tempo: { eccentricS: 0, pauseS: 0 },
				side: 'both',
				...over
			},
			channel,
			voiceFilled: []
		}
	};
}

const ctxOf = (events: HelioEvent[], now: number): CoachContext => ({
	now,
	events,
	catalog: CATALOG,
	equipment: eq,
	settings: DEFAULT_SETTINGS
});

describe('journal', () => {
	it('applies corrections and undos, and halves announced totals', () => {
		const a = setEv(T0, 's1', 'one-arm-row', 0, { load: dumbbell(10), reps: 10 });
		const b = setEv(T0 + 1, 's1', 'one-arm-row', 1, { load: dumbbell(10), reps: 9 });
		const evs: HelioEvent[] = [
			a,
			b,
			{
				id: 'c1',
				at: T0 + 5,
				v: 1,
				type: 'SetCorrected',
				payload: { setEventId: a.id, patch: { reps: 12 }, channel: 'voice_announced' }
			},
			{
				id: 'u1',
				at: T0 + 6,
				v: 1,
				type: 'SetUndone',
				payload: { setEventId: b.id, channel: 'tap' }
			}
		];
		const j = buildJournal(evs);
		expect(j.sets).toHaveLength(1);
		expect(j.sets[0].result.reps).toBe(12);
		expect(j.sets[0].w).toBe(0.5);
	});
});

describe('estimators', () => {
	const mk = (reps: number, rir: number | null, w = 1): EffSet => ({
		eventId: 'x',
		at: T0,
		sessionId: 's',
		blockId: 'b',
		exerciseId: 'one-arm-row',
		setIndex: 0,
		result: {
			mode: 'load_reps',
			load: dumbbell(20),
			reps,
			holdS: null,
			rir,
			tempo: { eccentricS: 0, pauseS: 0 },
			side: 'both'
		},
		channel: 'tap',
		w,
		planned: null
	});

	it('estimates a 1RM with Epley from reps and reserve, and inverts it', () => {
		expect(setE1rm(mk(10, 2), 20)).toBeCloseTo(20 * (1 + 12 / 30), 6);
		expect(loadForReps(28, 10, 2)).toBeCloseTo(20, 6);
		expect(setE1rm(mk(10, 2), 20, 1)).toBeLessThan(setE1rm(mk(10, 2), 20, 0)!);
	});

	it('smooths over sessions and shrinks the uncertainty', () => {
		const ses = [0, 1, 2, 3, 4, 5].map((i) => ({
			sessionId: `s${i}`,
			at: T0 + i * DAY,
			sets: [mk(10, 2)],
			rung: null,
			feeling: null,
			readiness: null
		}));
		const e1 = estimateStrength(ses.slice(0, 1), (l) => (l.kind === 'implement' ? l.kg : 0))!;
		const e6 = estimateStrength(ses, (l) => (l.kind === 'implement' ? l.kg : 0))!;
		expect(e6.e1rm).toBeCloseTo(28, 1);
		expect(e6.sigma).toBeLessThan(e1.sigma);
		expect(e6.n).toBe(6);
	});

	it('weighs a voice-announced total at half', () => {
		const kg = (l: Load) => (l.kind === 'implement' ? l.kg : 0);
		const mkSes = (sets: EffSet[]) => [
			{ sessionId: 'a', at: T0, sets: [mk(10, 2)], rung: null, feeling: null, readiness: null },
			{ sessionId: 'b', at: T0 + DAY, sets, rung: null, feeling: null, readiness: null }
		];
		const counted = estimateStrength(mkSes([mk(20, 2, 1)]), kg)!.e1rm;
		const announced = estimateStrength(mkSes([mk(20, 2, 0.5)]), kg)!.e1rm;
		expect(announced - 28).toBeLessThan(counted - 28);
	});

	it('estimates bodyweight capacity and the trend of the last 6 sessions', () => {
		const sets = (reps: number): EffSet[] => [
			{
				...mk(reps, 1),
				result: { ...mk(reps, 1).result, load: { kind: 'none' }, mode: 'bodyweight_reps' }
			}
		];
		const up = [10, 11, 12, 13, 14, 15].map((r, i) => ({
			sessionId: `s${i}`,
			at: T0 + i * DAY,
			sets: sets(r),
			rung: null,
			feeling: null,
			readiness: null
		}));
		const flat = [12, 12, 12, 12, 12, 12].map((r, i) => ({
			sessionId: `s${i}`,
			at: T0 + i * DAY,
			sets: sets(r),
			rung: null,
			feeling: null,
			readiness: null
		}));
		const down = [...up].reverse().map((s, i) => ({ ...s, at: T0 + i * DAY }));
		const kg = () => 0;
		expect(estimateCapacity(up)!.reps).toBeGreaterThan(13);
		expect(estimateResponse(up, 'bodyweight_reps', kg).trend).toBe('progress');
		expect(estimateResponse(flat, 'bodyweight_reps', kg).trend).toBe('stable');
		expect(estimateResponse(down, 'bodyweight_reps', kg).trend).toBe('decline');
		expect(estimateResponse(up.slice(0, 2), 'bodyweight_reps', kg).trend).toBe('stable');
	});

	it('decays muscle fatigue exponentially into 3 recovery levels', () => {
		const sets: EffSet[] = [0, 1, 2, 3].map((i) => ({
			...mk(10, 2),
			at: T0,
			setIndex: i,
			exerciseId: 'one-arm-row'
		}));
		const at = (h: number) =>
			recoveryLevels(muscleFatigue(sets, (id) => port.byId(id), T0 + h * 3_600_000));
		expect(at(1).back).toBe(2);
		expect(at(300).back).toBe(0);
		expect(at(24).back).toBeGreaterThanOrEqual(at(72).back);
		expect(at(1).quads).toBe(0);
	});

	it('flags a high 7d / 28d ratio only with enough history', () => {
		const old: EffSet[] = Array.from({ length: 28 }, (_, i) => ({
			...mk(10, 2),
			at: T0 + i * DAY
		}));
		const spike: EffSet[] = Array.from({ length: 40 }, (_, i) => ({
			...mk(10, 2),
			at: T0 + 28 * DAY + (i % 7) * 3600_000
		}));
		expect(loadRatio(old, T0 + 28 * DAY).level).toBe('normal');
		expect(loadRatio([...old, ...spike], T0 + 29 * DAY).level).toBe('high');
		expect(loadRatio(spike.slice(0, 5), T0 + 29 * DAY).level).toBe('normal');
	});
});

describe('simple catalog port', () => {
	it('lists achievable loads and the maximum', () => {
		const row = port.byId('one-arm-row')!;
		const loads = port.achievableLoads(row);
		expect(loads[0]).toEqual({ kind: 'implement', kg: 2, count: 1 });
		expect(loads[loads.length - 1]).toEqual({ kind: 'implement', kg: 24, count: 1 });
		expect(port.isAtMax(row, dumbbell(24))).toBe(true);
		expect(port.isAtMax(row, dumbbell(22))).toBe(false);
		expect(port.nextHarder(row)?.id).toBe('renegade-row');
	});
	it('marks infeasible exercises', () => {
		const p = createSimplePort(CATALOG, { items: [{ kind: 'mat' }] });
		expect(p.feasible(p.byId('push-up')!)).toBe(true);
		expect(p.feasible(p.byId('one-arm-row')!)).toBe(false);
	});
});

describe('cold start and calibration', () => {
	it('proposes prudent, achievable, calibrating sessions without history', () => {
		const plan = engine.planSession(ctxOf([], T0), { availableMin: 45, readiness: null });
		expect(plan.blocks.length).toBeGreaterThan(2);
		for (const b of plan.blocks) {
			const ex = port.byId(b.exerciseId)!;
			expect(b.sets.length).toBeGreaterThan(0);
			if (b.sets[0].load.kind !== 'none')
				expect(
					port.achievableLoads(ex).some((l) => JSON.stringify(l) === JSON.stringify(b.sets[0].load))
				).toBe(true);
			expect(b.sets[0].rirTarget).toBeGreaterThanOrEqual(1);
		}
		expect(plan.checks.some((c) => c.includes('calibration'))).toBe(true);
		const heavy = plan.blocks.find((b) => b.exerciseId === 'db-bench-press');
		if (heavy) expect((heavy.sets[0].load as { kg: number }).kg).toBeLessThanOrEqual(8);
	});

	it('does not start hard variants before easier ones', () => {
		const plan = engine.planSession(ctxOf([], T0), { availableMin: 60, readiness: null });
		const ids = plan.blocks.map((b) => b.exerciseId);
		expect(ids).not.toContain('archer-push-up');
		expect(ids).not.toContain('bulgarian-split-squat');
	});
});

describe('isometric', () => {
	const hold = (session: number, holds: number[], planned: number) =>
		holds
			.map((h, i) => {
				const e = setEv(T0 + session * 2 * DAY + i * 100_000, `h${session}`, 'plank', i, {
					mode: 'isometric',
					reps: null,
					holdS: h,
					rir: null
				});
				const p = e.payload as { blockId: string };
				p.blockId = `h${session}-plank`;
				return e;
			})
			.concat([
				{
					id: `ss${session}`,
					at: T0 + session * 2 * DAY - 1,
					v: 1,
					type: 'SessionStarted',
					payload: {
						sessionId: `h${session}`,
						plan: {
							sessionId: `h${session}`,
							name: 'x',
							estimatedMin: 10,
							checks: [],
							blocks: [
								{
									blockId: `h${session}-plank`,
									exerciseId: 'plank',
									restS: 60,
									supersetWith: null,
									rung: 'reps',
									sets: holds.map((_, i) => ({
										index: i,
										mode: 'isometric' as const,
										load: { kind: 'none' as const },
										repsMin: null,
										repsMax: null,
										plannedReps: null,
										holdS: planned,
										tempo: { eccentricS: 0, pauseS: 0 },
										rirTarget: null,
										source: 'coach' as const,
										suggestionId: null
									}))
								}
							]
						},
						readiness: null
					}
				} as HelioEvent
			]);

	it('adds 5 s when every set reaches the target', () => {
		const evs = [...hold(0, [30, 30, 30], 30)].sort((a, b) => a.at - b.at);
		const plan = engine.planSession(ctxOf(evs, T0 + 3 * DAY), {
			availableMin: 60,
			readiness: null
		});
		const b = plan.blocks.find((x) => x.exerciseId === 'plank');
		expect(b?.sets[0].holdS).toBe(35);
	});
	it('keeps the target when a set falls short', () => {
		const evs = [...hold(0, [30, 30, 24], 30)].sort((a, b) => a.at - b.at);
		const plan = engine.planSession(ctxOf(evs, T0 + 3 * DAY), {
			availableMin: 60,
			readiness: null
		});
		const b = plan.blocks.find((x) => x.exerciseId === 'plank');
		expect(b?.sets[0].holdS).toBeLessThanOrEqual(30);
	});
	it('moves to a harder variant beyond 60 s', () => {
		const evs = [...hold(0, [60, 60, 60], 60)].sort((a, b) => a.at - b.at);
		const plan = engine.planSession(ctxOf(evs, T0 + 3 * DAY), {
			availableMin: 60,
			readiness: null
		});
		expect(plan.blocks.some((x) => x.exerciseId === 'plank-reach')).toBe(true);
		expect(plan.blocks.find((x) => x.exerciseId === 'plank')).toBeUndefined();
	});
});

describe('in-session adjustment', () => {
	function session(
		reps: number[],
		opts: {
			load: number;
			rirs?: (number | null)[];
			readiness?: 'fresh' | null;
			strategy?: 'fixed' | 'variable';
		}
	) {
		const sets = reps.map((_, i) => ({
			index: i,
			mode: 'load_reps' as const,
			load: dumbbell(opts.load),
			repsMin: 8,
			repsMax: 12,
			plannedReps: 10,
			holdS: null,
			tempo: { eccentricS: 0, pauseS: 0 },
			rirTarget: 2,
			source: 'coach' as const,
			suggestionId: null
		}));
		const plannedSets = [
			...sets,
			...Array.from({ length: 3 - reps.length }, (_, k) => ({ ...sets[0], index: reps.length + k }))
		];
		const evs: HelioEvent[] = [
			{
				id: 'ss',
				at: T0,
				v: 1,
				type: 'SessionStarted',
				payload: {
					sessionId: 'S',
					readiness: opts.readiness ?? null,
					plan: {
						sessionId: 'S',
						name: 'x',
						estimatedMin: 30,
						checks: [],
						blocks: [
							{
								blockId: 'S-b-one-arm-row',
								exerciseId: 'one-arm-row',
								restS: 90,
								supersetWith: null,
								rung: 'load',
								sets: plannedSets
							}
						]
					}
				}
			} as HelioEvent
		];
		reps.forEach((r, i) =>
			evs.push(
				setEv(T0 + 1000 * (i + 1), 'S', 'one-arm-row', i, {
					load: dumbbell(opts.load),
					reps: r,
					rir: opts.rirs?.[i] ?? 2
				})
			)
		);
		const ctx = ctxOf(evs, T0 + 60_000);
		if (opts.strategy)
			ctx.settings = {
				...DEFAULT_SETTINGS,
				coach: { ...DEFAULT_SETTINGS.coach, loadStrategy: opts.strategy }
			};
		return { ctx, last: evs[evs.length - 1].id };
	}

	it('lowers the next sets after a failed set', () => {
		const { ctx, last } = session([5], { load: 20 });
		const adj = engine.adjustAfterSet(ctx, 'S', last);
		expect(adj.map((a) => a.setIndex)).toEqual([1, 2]);
		expect(adj[0].suggestion.field).toBe('load');
		expect((adj[0].suggestion.value as { kg: number }).kg).toBe(18);
	});
	it('raises the next sets by one step after an overshoot of more than 2 reps', () => {
		const { ctx, last } = session([15], { load: 12 });
		const adj = engine.adjustAfterSet(ctx, 'S', last);
		expect(adj[0].suggestion.field).toBe('load');
		expect((adj[0].suggestion.value as { kg: number }).kg).toBe(14);
	});
	it('switches to tempo instead of raising at the maximum', () => {
		const { ctx, last } = session([15], { load: 24 });
		const adj = engine.adjustAfterSet(ctx, 'S', last);
		expect(adj[0].suggestion.field).toBe('tempo');
		expect(adj[0].suggestion.reasonKey).toBe('adjust.exceed.capped');
	});
	it('does nothing for an on-target set, and offers a bonus set when fresh', () => {
		const a = session([10], { load: 12 });
		expect(engine.adjustAfterSet(a.ctx, 'S', a.last)).toEqual([]);
		const b = session([10, 10, 14], { load: 12, readiness: 'fresh' });
		const adj = engine.adjustAfterSet(b.ctx, 'S', b.last);
		expect(adj.some((x) => x.suggestion.field === 'sets' && x.setIndex === 3)).toBe(true);
	});
	it('recomputes the next load from the reserve with the variable strategy', () => {
		const { ctx, last } = session([10], { load: 12, rirs: [0], strategy: 'variable' });
		const adj = engine.adjustAfterSet(ctx, 'S', last);
		expect(adj[0]?.suggestion.reasonKey).toBe('adjust.variable');
		expect((adj[0].suggestion.value as { kg: number }).kg).toBe(10);
		const fixed = session([10], { load: 12, rirs: [0], strategy: 'fixed' });
		expect(engine.adjustAfterSet(fixed.ctx, 'S', fixed.last)).toEqual([]);
	});
	it('gives nothing in logbook mode', () => {
		const { ctx, last } = session([5], { load: 20 });
		ctx.settings = {
			...DEFAULT_SETTINGS,
			coach: { ...DEFAULT_SETTINGS.coach, autonomy: 'logbook' }
		};
		expect(engine.adjustAfterSet(ctx, 'S', last)).toEqual([]);
		const plan = engine.planSessionDetailed(ctx, { availableMin: 30, readiness: null });
		expect(plan.suggestions).toEqual([]);
		expect(plan.plan.blocks.every((b) => b.sets.every((s) => s.suggestionId === null))).toBe(true);
	});
});

describe('forme du jour', () => {
	it('lowers sets and raises the reserve when tired', () => {
		const normal = engine.planSession(ctxOf([], T0), { availableMin: 60, readiness: null });
		const tired = engine.planSession(ctxOf([], T0), { availableMin: 60, readiness: 'tired' });
		const sets = (p: typeof normal) => p.blocks.reduce((a, b) => a + b.sets.length, 0);
		expect(sets(tired)).toBeLessThanOrEqual(sets(normal));
		expect(tired.blocks[0].sets[0].rirTarget!).toBe(normal.blocks[0].sets[0].rirTarget! + 1);
	});
});

describe('alternatives', () => {
	it('ranks same-muscle alternatives, keeps prudence and a feasible start', () => {
		const evs: HelioEvent[] = [
			setEv(T0, 's0', 'db-shoulder-press', 0, {
				load: { kind: 'implement', kg: 10, count: 2 },
				reps: 10
			}),
			{
				id: 'cz',
				at: T0 + 1,
				v: 1,
				type: 'CautionReported',
				payload: { zone: 'shoulder', exerciseId: 'db-shoulder-press' }
			}
		];
		const alts = engine.alternatives(ctxOf(evs, T0 + 2), 'db-shoulder-press', 'pain');
		expect(alts.length).toBeGreaterThanOrEqual(1);
		expect(alts.map((a) => a.rank)).toEqual(alts.map((_, i) => i + 1));
		expect(alts.map((a) => a.exerciseId)).not.toContain('db-shoulder-press');
		expect(['lateral-raise', 'band-lateral-raise']).toContain(alts[0].exerciseId);
		for (const a of alts) {
			const ex = port.byId(a.exerciseId)!;
			expect(port.feasible(ex)).toBe(true);
			expect(a.startingSuggestion.reason.length).toBeGreaterThan(0);
			expect(wordCount(a.startingSuggestion.reason)).toBeLessThan(25);
			expect(a.startingSuggestion.data.length).toBeGreaterThan(0);
		}
		const band = alts.find((a) => a.exerciseId === 'band-lateral-raise');
		expect(band).toBeDefined();
	});

	it('starts 10 % below the estimate from the original, without history', () => {
		const sets = [0, 1, 2].map((i) =>
			setEv(T0 + i, 's0', 'one-arm-row', i, { load: dumbbell(20), reps: 10, rir: 2 })
		);
		const alts = engine.alternatives(ctxOf(sets, T0 + DAY), 'one-arm-row', null);
		const rowVariant = alts.find((a) => a.exerciseId === 'renegade-row');
		expect(rowVariant).toBeDefined();
		const v = rowVariant!.startingSuggestion;
		expect(v.field).toBe('load');
		expect((v.value as { kg: number }).kg).toBeLessThanOrEqual(
			0.9 * loadForReps(20 * (1 + 12 / 30), 9, 4)
		);
	});
});

describe('safety and overrides', () => {
	it('stays put on a locked exercise', () => {
		const evs: HelioEvent[] = [
			setEv(T0, 's0', 'one-arm-row', 0, { load: dumbbell(10), reps: 12 }),
			setEv(T0, 's0', 'one-arm-row', 1, { load: dumbbell(10), reps: 12 }),
			{
				id: 'o',
				at: T0 + 1,
				v: 1,
				type: 'CoachOverride',
				payload: { exerciseId: 'one-arm-row', locked: true }
			}
		];
		const d = engine.planSessionDetailed(ctxOf(evs, T0 + 2 * DAY), {
			availableMin: 60,
			readiness: null
		});
		const b = d.plan.blocks.find((x) => x.exerciseId === 'one-arm-row');
		if (b) {
			expect(b.sets[0].source).toBe('last_time');
			expect((b.sets[0].load as { kg: number }).kg).toBe(10);
			expect(b.sets[0].suggestionId).toBeNull();
		}
	});

	it('advises consulting after 3 reports in 30 days', () => {
		const evs: HelioEvent[] = [0, 1, 2].map(
			(i) =>
				({
					id: `c${i}`,
					at: T0 + i * DAY,
					v: 1,
					type: 'CautionReported',
					payload: { zone: 'knee', exerciseId: null }
				}) as HelioEvent
		);
		const plan = engine.planSession(ctxOf(evs, T0 + 3 * DAY), {
			availableMin: 45,
			readiness: null
		});
		expect(plan.checks.some((c) => c.includes('consulter'))).toBe(true);
	});

	it('exposes recovery per muscle', () => {
		const evs = [0, 1, 2, 3].map((i) => setEv(T0, 's0', 'goblet-squat', i, { load: dumbbell(16) }));
		const rec = engine.recovery(ctxOf(evs, T0 + 3_600_000));
		expect(rec.quads).toBeGreaterThanOrEqual(1);
		expect(rec.chest).toBe(0);
		expect(Object.keys(rec).sort()).toEqual([
			'back',
			'biceps',
			'chest',
			'core',
			'glutes_hams',
			'quads',
			'shoulders',
			'triceps'
		]);
	});

	it('halves the progression step after 3 refused increases', () => {
		const env = createEnv(ctxOf([], T0));
		expect(env.stepHalved('one-arm-row')).toBe(false);
		const mk = (i: number): HelioEvent[] => {
			const s = {
				id: `sg${i}`,
				exerciseId: 'one-arm-row',
				sessionId: 'x',
				field: 'load' as const,
				value: dumbbell(12),
				previous: dumbbell(10),
				reasonKey: 'load.up',
				reason: 'r',
				data: [],
				confidence: 3 as const,
				rung: 'load' as const,
				engineVersion: '1.0.0'
			};
			return [
				{
					id: `sh${i}`,
					at: T0 + i * 10,
					v: 1,
					type: 'SuggestionShown',
					payload: { suggestion: s }
				},
				{
					id: `sr${i}`,
					at: T0 + i * 10 + 1,
					v: 1,
					type: 'SuggestionResolved',
					payload: { suggestionId: s.id, outcome: 'refused', finalValue: null }
				}
			] as HelioEvent[];
		};
		const evs = [0, 1, 2].flatMap(mk);
		expect(createEnv(ctxOf(evs, T0 + 1000)).stepHalved('one-arm-row')).toBe(true);
	});
});

describe('explanations', () => {
	it('keeps every template under 25 words once rendered', () => {
		const sample = {
			ex: 'Rowing un bras',
			load: '24 kg',
			from: '22 kg',
			to: '24 kg',
			reps: 12,
			max: 15,
			variant: 'Rowing renégat',
			days: 21,
			zone: 'épaule',
			hold: 35,
			last: 12,
			rir: 4,
			target: 2,
			min: 11,
			weeks: 5,
			sets: 4,
			real: '2,0',
			n: 2,
			value: '8 kg × 9'
		};
		for (const [k, t] of Object.entries(TEMPLATES)) {
			const out = render(k, sample);
			expect(wordCount(out), k).toBeLessThan(25);
			expect(out, k).not.toMatch(/\{/);
			expect(t.length).toBeGreaterThan(0);
		}
	});
	it('formats readable data', () => {
		expect(fmtDate(Date.UTC(2026, 11, 12, 10))).toBe('12 déc.');
		expect(fmtSets({ kind: 'implement', kg: 24, count: 1 }, [12, 12, 12])).toBe(
			'24 kg × 12 · 12 · 12'
		);
		expect(fmtSets({ kind: 'implement', kg: 22.5, count: 1 }, [10])).toBe('22,5 kg × 10');
	});
	it('maps sessions and uncertainty to a 1 to 5 confidence', () => {
		expect(confidenceOf(0, null)).toBe(1);
		expect(confidenceOf(2, 0.1)).toBe(2);
		expect(confidenceOf(9, 0.02)).toBe(5);
		expect(confidenceOf(9, 0.3)).toBeLessThan(5);
	});
	it('derives ids from content only', () => {
		expect(hash('a', 1)).toBe(hash('a', 1));
		expect(hash('a', 1)).not.toBe(hash('a', 2));
	});
});
