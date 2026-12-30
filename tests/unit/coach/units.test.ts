import { describe, expect, it } from 'vitest';
import { createCoachEngine } from '../../../src/lib/coach/engine';
import { createEnv } from '../../../src/lib/coach/env';
import { StrengthFilter } from '../../../src/lib/coach/estimators/model';
import { createCatalogPort } from '../../../src/lib/coach/catalog-port';
import { EXERCISES } from '../../../src/lib/catalog';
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

describe('estimators (model replayed from the journal)', () => {
	/** Sessions of one exercise, every gapDays days: [reps, rir] per set. */
	function history(
		exerciseId: string,
		load: Load,
		sessions: [number, number | null][][],
		channel: 'tap' | 'voice_counted' | 'voice_announced' = 'tap',
		gapDays = 1
	): HelioEvent[] {
		const mode = load.kind === 'none' ? 'bodyweight_reps' : 'load_reps';
		return sessions.flatMap((sets, i) =>
			sets.map(([reps, rir], k) =>
				setEv(
					T0 + i * gapDays * DAY + k * 100_000,
					`h${exerciseId}${i}`,
					exerciseId,
					k,
					{ mode, load, reps, rir },
					channel
				)
			)
		);
	}
	const modelOf = (events: HelioEvent[], exerciseId: string, now = T0 + 30 * DAY) =>
		createEnv(ctxOf(events, now)).models().byEx.get(exerciseId)!;

	it('rebuilds a strength filter per exercise from reps and reserve', () => {
		const ses: [number, number | null][][] = Array.from({ length: 6 }, () => [
			[10, 2],
			[10, 2],
			[10, 2]
		]);
		const one = modelOf(history('one-arm-row', dumbbell(20), ses.slice(0, 1)), 'one-arm-row');
		const six = modelOf(history('one-arm-row', dumbbell(20), ses), 'one-arm-row');
		expect(six.filter.estimate().value).toBeGreaterThan(24);
		expect(six.filter.estimate().value).toBeLessThan(30);
		expect(six.filter.confidence()).toBeGreaterThanOrEqual(one.filter.confidence());
		expect(six.sessions).toBe(6);
	});

	it('weighs a voice-announced total at half', () => {
		const first: [number, number | null][][] = [[[10, 2]], [[10, 2]]];
		const counted: [number, number | null][][] = [...first, [[20, 2]]];
		const a = modelOf(history('one-arm-row', dumbbell(20), counted), 'one-arm-row');
		const b = modelOf(
			history('one-arm-row', dumbbell(20), counted, 'voice_announced'),
			'one-arm-row'
		);
		const base = modelOf(history('one-arm-row', dumbbell(20), first), 'one-arm-row');
		const move = (m: typeof a) => Math.abs(m.filter.m[0] - base.filter.m[0]);
		expect(move(b)).toBeLessThan(move(a));
	});

	it('reads bodyweight capacity and the trend of the slope', () => {
		const run = (reps: number[]) =>
			modelOf(
				history(
					'push-up',
					{ kind: 'none' },
					reps.map((r): [number, number | null][] => [[r, 1]]),
					'tap',
					3
				),
				'push-up',
				T0 + 40 * DAY
			);
		// One session every 3 days, one rep more each time.
		const up = run([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
		expect(up.filter.estimate().value).toBeGreaterThan(14);
		expect(up.filter.trend()).toBe('progress');
		expect(run([12, 12, 12, 12, 12, 12, 12, 12]).filter.trend()).toBe('stable');
		expect(run([10, 11]).filter.trend()).toBe('stable');
	});

	it('reads a falling slope as a decline', () => {
		const f = new StrengthFilter({ mode: 'bodyweight', s0: Math.log(20) });
		[19, 18, 17, 16, 15, 14, 13, 12, 11, 10].forEach((reps, i) =>
			f.updateSession([{ reps, rir: 1, setIndex: 0 }], { rirTarget: 2 }, (i * 3) / 7)
		);
		expect(f.trend()).toBe('decline');
	});

	it('decays muscle fatigue exponentially into 3 recovery levels, with a time of return', () => {
		const sets = (n: number) =>
			Array.from({ length: n }, (_, k) =>
				setEv(T0 + k, 's0', 'one-arm-row', k, { load: dumbbell(20), reps: 10, rir: 2 })
			);
		const at = (h: number, n = 8) => createEnv(ctxOf(sets(n), T0 + h * 3_600_000)).recovery();
		expect(at(1).back).toBe(2);
		expect(at(1, 4).back).toBe(1);
		expect(at(300).back).toBe(0);
		expect(at(24).back).toBeGreaterThanOrEqual(at(72).back);
		expect(at(1).quads).toBe(0);
		const m = createEnv(ctxOf(sets(8), T0)).models().fatigue;
		expect(m.level(T0 / 3_600_000 + 24, 'back').readyAtHours).toBeGreaterThan(T0 / 3_600_000 + 24);
	});

	it('keeps the reserve bias within bounds even on inconsistent data', () => {
		// Short reserve declared on sets the model finds far too light: the bias must not run away.
		const calm: [number, number | null][][] = Array.from({ length: 5 }, () => [[10, 2]]);
		const wild: [number, number | null][][] = Array.from({ length: 12 }, () => [
			[3, 0],
			[3, 0]
		]);
		const m = createEnv(
			ctxOf(history('one-arm-row', dumbbell(20), [...calm, ...wild]), T0 + 30 * DAY)
		).models();
		expect(Math.abs(m.bias.value)).toBeLessThanOrEqual(2);
	});

	it('replays to identical states', () => {
		const ses: [number, number | null][][] = Array.from({ length: 8 }, (_, i) => [
			[10 + (i % 3), i % 2 ? 2 : null],
			[9, 2]
		]);
		const ev = history('one-arm-row', dumbbell(16), ses);
		const a = modelOf(ev, 'one-arm-row');
		const b = modelOf([...ev], 'one-arm-row');
		expect(a.filter.m).toEqual(b.filter.m);
		expect(a.filter.P).toEqual(b.filter.P);
	});

	it('flags a high 7d / 28d ratio only with enough history', () => {
		const mk = (at: number): EffSet => ({
			eventId: 'x',
			at,
			sessionId: 's',
			blockId: 'b',
			exerciseId: 'one-arm-row',
			setIndex: 0,
			result: {
				mode: 'load_reps',
				load: dumbbell(20),
				reps: 10,
				holdS: null,
				rir: 2,
				tempo: { eccentricS: 0, pauseS: 0 },
				side: 'both'
			},
			channel: 'tap',
			w: 1,
			planned: null
		});
		const old: EffSet[] = Array.from({ length: 28 }, (_, i) => mk(T0 + i * DAY));
		const spike: EffSet[] = Array.from({ length: 40 }, (_, i) =>
			mk(T0 + 28 * DAY + (i % 7) * 3600_000)
		);
		expect(loadRatio(old, T0 + 28 * DAY).level).toBe('normal');
		expect(loadRatio([...old, ...spike], T0 + 29 * DAY).level).toBe('high');
		expect(loadRatio(spike.slice(0, 5), T0 + 29 * DAY).level).toBe('normal');
	});
});

describe('catalog ports', () => {
	const real = createCatalogPort(CATALOG, eq);
	it('gives the same loads as the simple port on a plain adjustable-dumbbell kit', () => {
		for (const ex of CATALOG.filter((e) => real.feasible(e)))
			expect(real.achievableLoads(ex), ex.id).toEqual(port.achievableLoads(ex));
		expect(real.loadKg({ kind: 'band', levelId: 'black' })).toBe(12);
	});
	it('reads "dumbbell_adjustable" as any dumbbells, fixed ones included', () => {
		const fixed = createCatalogPort(CATALOG, {
			items: [
				{ kind: 'dumbbell_fixed', weightsKg: [8, 12, 16], pairs: true },
				{ kind: 'bench', incline: false }
			]
		});
		const row = fixed.byId('one-arm-row')!;
		expect(fixed.feasible(row)).toBe(true);
		expect(fixed.achievableLoads(row).map((l) => fixed.loadKg(l))).toEqual([8, 12, 16]);
		expect(fixed.isAtMax(row, dumbbell(16))).toBe(true);
		expect(fixed.isAtMax(row, dumbbell(12))).toBe(false);
		expect(fixed.nextHarder(row)?.id).toBe('renegade-row');
		expect(fixed.feasible(fixed.byId('db-bench-press')!)).toBe(true);
		expect(createCatalogPort(CATALOG, { items: [{ kind: 'mat' }] }).feasible(row)).toBe(false);
	});
	it('plans a session on the real catalog', () => {
		const ctx = { ...ctxOf([], T0), catalog: EXERCISES };
		const plan = createCoachEngine().planSession(ctx, { availableMin: 45, readiness: null });
		const p = createCatalogPort(EXERCISES, eq);
		expect(plan.blocks.length).toBeGreaterThan(2);
		for (const b of plan.blocks) {
			const ex = p.byId(b.exerciseId)!;
			expect(p.feasible(ex)).toBe(true);
			if (b.sets[0].load.kind !== 'none')
				expect(
					p.achievableLoads(ex).some((l) => JSON.stringify(l) === JSON.stringify(b.sets[0].load))
				).toBe(true);
		}
	});
});

describe('declared preferences', () => {
	it('an avoided family leaves the plan', () => {
		const fam = (prefs: object): HelioEvent =>
			({
				id: 'p',
				at: T0 - 1,
				type: 'SettingChanged',
				payload: { key: 'preferences.families', value: prefs }
			}) as unknown as HelioEvent;
		const base = { ...ctxOf([], T0), catalog: EXERCISES };
		const engine = createCoachEngine();
		const plain = engine.planSession(base, { availableMin: 45, readiness: null });
		const p = createCatalogPort(EXERCISES, eq);
		const squatIn = (blocks: typeof plain.blocks) =>
			blocks.some((b) => p.byId(b.exerciseId)!.pattern === 'squat');
		expect(squatIn(plain.blocks)).toBe(true);
		const avoided = engine.planSession(
			{ ...base, events: [fam({ squat: -1 })] },
			{ availableMin: 45, readiness: null }
		);
		expect(squatIn(avoided.blocks)).toBe(false);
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
		// At least one step down; the model may go lower when the next set needs it.
		const kg = (adj[0].suggestion.value as { kg: number }).kg;
		expect(kg).toBeLessThanOrEqual(18);
		expect(kg).toBeGreaterThanOrEqual(10);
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

describe('reserve too low, all reps done', () => {
	it('keeps the load, asks for fewer reps, and shows the strength without its trend', () => {
		const evs = ['s0', 's1'].flatMap((s, i) =>
			[0, 1, 2].map((k) =>
				setEv(T0 + i * 3 * DAY + k, s, 'one-arm-row', k, {
					load: dumbbell(18),
					reps: 8,
					rir: 1
				})
			)
		);
		const plan = engine.planSessionDetailed(ctxOf(evs, T0 + 7 * DAY), {
			availableMin: 60,
			readiness: null
		});
		const eased = plan.suggestions.find((x) => x.reasonKey === 'load.ease');
		expect(eased?.exerciseId).toBe('one-arm-row');
		expect(eased?.reason).toMatch(/^18\skg tenus : on garde la charge\. Vise \d+ reps/);
		const first = plan.plan.blocks.find((b) => b.exerciseId === 'one-arm-row')?.sets[0];
		expect(first?.load).toEqual(dumbbell(18));
		const force = eased?.data.find((d) => d.label === 'Force estimée');
		expect(force?.value).not.toContain('par semaine');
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

	it('starts below the median estimate of the original, by the quantile p*, without history', () => {
		const sets = [0, 1, 2].map((i) =>
			setEv(T0 + i, 's0', 'one-arm-row', i, { load: dumbbell(20), reps: 10, rir: 2 })
		);
		const alts = engine.alternatives(ctxOf(sets, T0 + DAY), 'one-arm-row', null);
		const rowVariant = alts.find((a) => a.exerciseId === 'renegade-row');
		expect(rowVariant).toBeDefined();
		const v = rowVariant!.startingSuggestion;
		expect(v.field).toBe('load');
		expect((v.value as { kg: number }).kg).toBeLessThanOrEqual(20);
	});

	it('transfers the prior between exercises of the same kind of load, with a margin from the uncertainty', () => {
		const sets = [0, 1, 2].map((i) =>
			setEv(T0 + i, 's0', 'lateral-raise', i, {
				load: { kind: 'implement', kg: 8, count: 2 },
				reps: 12,
				rir: 2
			})
		);
		const alts = engine.alternatives(ctxOf(sets, T0 + DAY), 'lateral-raise', null);
		const press = alts.find((a) => a.exerciseId === 'db-shoulder-press');
		expect(press).toBeDefined();
		expect(press!.startingSuggestion.reasonKey).toBe('swap.start');
		// 8 kg x 12 at reserve 2: 1RM of 11.5 kg, median load for 8 reps + reserve 2 about 9 kg.
		const kg = (press!.startingSuggestion.value as { kg: number }).kg;
		expect(kg).toBeLessThanOrEqual(8);
		expect(kg).toBeGreaterThanOrEqual(4);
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
	it('says why the load goes down, and words a sure bet plainly', () => {
		const lower = render('load.lower', { from: '18 kg', to: '14 kg', reps: 8, rir: 3 });
		expect(lower).toBe(
			'À 18 kg, finir tes 8 reps avec 3 en réserve n’est pas assez sûr. On descend à 14 kg.'
		);
		expect(wordCount(lower)).toBeLessThan(25);
		const up = { from: '14 kg', to: '16 kg', reps: 8 };
		expect(render('load.up', { ...up, tenths: 10 })).toContain('8 reps à coup sûr.');
		expect(render('load.up', { ...up, tenths: 9 })).toContain('8 reps 9 fois sur 10.');
	});
	it('formats readable data', () => {
		expect(fmtDate(Date.UTC(2026, 11, 12, 10))).toBe('12 déc.');
		expect(fmtSets({ kind: 'implement', kg: 24, count: 1 }, [12, 12, 12])).toBe(
			'24\u00a0kg\u00a0×\u00a012 · 12 · 12'
		);
		expect(fmtSets({ kind: 'implement', kg: 22.5, count: 1 }, [10])).toBe(
			'22,5\u00a0kg\u00a0×\u00a010'
		);
		expect(fmtSets({ kind: 'implement', kg: 18, count: 2 }, [12])).toBe(
			'2\u00a0×\u00a018\u00a0kg\u00a0×\u00a012'
		);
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
