import { beforeAll, describe, expect, it } from 'vitest';
import { createCoachEngine } from '../../../src/lib/coach/engine';
import { zonesOf } from '../../../src/lib/coach/zones';
import { wordCount } from '../../../src/lib/coach/util';
import { TEMPLATES } from '../../../src/lib/coach/explain';
import { MUSCLES, type Load } from '../../../src/lib/domain';
import { CATALOG } from './fixtures';
import { MODEL_VERSION } from '../../../src/lib/coach/estimators/model';
import { SCENARIOS, runSim, DAY, type SimResult } from './sim';
import { idxIn, isAchievable, loadStr, perfByExercise, weeklySets } from './analysis';

const engine = createCoachEngine();
const results: Record<string, SimResult> = {};

beforeAll(() => {
	for (const [k, sc] of Object.entries(SCENARIOS)) results[k] = runSim(sc, engine);
}, 120_000);

describe.each(Object.keys(SCENARIOS))('invariants (%s)', (key) => {
	it('runs 6 months, 3 sessions a week', () => {
		expect(results[key].sessions.length).toBeGreaterThanOrEqual(key === 'vacation' ? 63 : 78);
	});

	it('never proposes an unachievable load', () => {
		const r = results[key];
		for (const s of r.sessions) {
			for (const b of s.plan.blocks)
				for (const p of b.sets) expect(isAchievable(r.port, b.exerciseId, p.load)).toBe(true);
			for (const a of s.adjustments)
				if (a.suggestion.field === 'load') {
					const exId = a.suggestion.exerciseId!;
					expect(isAchievable(r.port, exId, a.suggestion.value as Load)).toBe(true);
				}
		}
	});

	it('never raises the load by more than one step per session, nor after a failure', () => {
		const r = results[key];
		const perf = perfByExercise(r);
		r.sessions.forEach((s, i) => {
			for (const b of s.plan.blocks) {
				const ex = r.port.byId(b.exerciseId)!;
				if (ex.mode !== 'load_reps') continue;
				const prev = (perf.get(b.exerciseId) ?? []).filter((p) => p.sessionIdx < i).pop();
				if (!prev || s.at - prev.at > 10 * DAY) continue;
				const before = idxIn(r.port, b.exerciseId, prev.modalLoad);
				const planned = idxIn(r.port, b.exerciseId, b.sets[0].load);
				expect(planned - before, `${b.exerciseId} plan ${i}`).toBeLessThanOrEqual(1);
				if (prev.failed)
					expect(planned, `${b.exerciseId} after failure, plan ${i}`).toBeLessThanOrEqual(before);
			}
		});
		for (const [exId, p] of perf)
			for (let i = 1; i < p.length; i++) {
				if (p[i].at - p[i - 1].at > 10 * DAY) continue;
				const d = idxIn(r.port, exId, p[i].modalLoad) - idxIn(r.port, exId, p[i - 1].modalLoad);
				expect(d, `${exId} performed, session ${p[i].sessionIdx}`).toBeLessThanOrEqual(1);
			}
	});

	it('never adds 2 sets per muscle from one week to the next', () => {
		const w = weeklySets(results[key]);
		const deloadWeeks = new Set(
			results[key].events
				.filter((e) => e.type === 'DeloadDecision')
				.map((e) =>
					Math.floor(
						((e.payload as { weekStart: number }).weekStart - Date.UTC(2026, 0, 5)) / (7 * DAY)
					)
				)
		);
		const weeks = [...w.keys()].sort((a, b) => a - b);
		for (let i = 1; i < weeks.length; i++) {
			if (weeks[i] !== weeks[i - 1] + 1 || deloadWeeks.has(weeks[i - 1])) continue;
			for (const m of MUSCLES) {
				const before = w.get(weeks[i - 1])![m];
				const after = w.get(weeks[i])![m];
				if (before > 0) expect(after - before, `${m} week ${weeks[i]}`).toBeLessThanOrEqual(1);
			}
		}
	});

	it('gives every suggestion a short reason and data', () => {
		const r = results[key];
		for (const s of r.sessions) {
			const all = [...s.suggestions, ...s.adjustments.map((a) => a.suggestion)];
			for (const sg of all) {
				expect(sg.reason.length).toBeGreaterThan(0);
				expect(wordCount(sg.reason)).toBeLessThan(25);
				expect(sg.data.length).toBeGreaterThan(0);
				expect(TEMPLATES[sg.reasonKey], sg.reasonKey).toBeDefined();
				expect(sg.engineVersion).toBe(MODEL_VERSION);
			}
			const ids = new Set(s.suggestions.map((x) => x.id));
			for (const b of s.plan.blocks)
				for (const p of b.sets) if (p.suggestionId) expect(ids.has(p.suggestionId)).toBe(true);
		}
	});

	it('is deterministic: the same journal gives identical plans', () => {
		const r = results[key];
		const i = Math.floor(r.sessions.length / 2);
		const a = engine.planSessionDetailed(r.ctxAt(i), { availableMin: 45, readiness: null });
		const b = engine.planSessionDetailed(r.ctxAt(i), { availableMin: 45, readiness: null });
		expect(a).toEqual(b);
		expect(a.plan).toEqual(r.sessions[i].plan);
	});
});

describe('capped load (24 kg)', () => {
	it('walks the ladder and never raises the load at the maximum', () => {
		const r = results.capped;
		const rungs = new Set<string>();
		let cappedBlocks = 0;
		const perf = perfByExercise(r);
		for (const s of r.sessions) {
			for (const b of s.plan.blocks) {
				const ex = r.port.byId(b.exerciseId)!;
				if (ex.mode !== 'load_reps') continue;
				const hist = (perf.get(b.exerciseId) ?? []).filter(
					(p) => p.sessionIdx < r.sessions.indexOf(s)
				);
				const last = hist[hist.length - 1];
				if (last && r.port.isAtMax(ex, last.modalLoad)) {
					cappedBlocks++;
					expect(b.rung, `${b.exerciseId} s${r.sessions.indexOf(s)}`).not.toBe('load');
					expect(r.port.isAtMax(ex, b.sets[0].load)).toBe(true);
					rungs.add(b.rung);
					const sug = s.suggestions.find((x) => x.id === b.sets[0].suggestionId)!;
					expect(['reps', 'tempo', 'variant']).toContain(sug.field);
					expect(sug.rung).not.toBe('load');
				}
			}
		}
		expect(cappedBlocks).toBeGreaterThan(10);
		expect(rungs.has('reps')).toBe(true);
		expect(rungs.has('tempo')).toBe(true);
		for (const name of ['one-arm-row', 'goblet-squat'])
			expect(
				perf.get(name)?.some((p) => r.port.isAtMax(r.port.byId(name)!, p.modalLoad)),
				name
			).toBe(true);
	});

	it('moves to a harder variant when the ladder reaches that rung', () => {
		const r = results.capped;
		const variants = r.sessions.flatMap((s) => s.suggestions.filter((x) => x.field === 'variant'));
		expect(variants.length).toBeGreaterThan(0);
		for (const v of variants) {
			expect(CATALOG.find((e) => e.id === v.value)).toBeDefined();
			expect(CATALOG.find((e) => e.id === v.previous)?.harder).toBe(v.value);
		}
	});
});

describe('plateau', () => {
	it('proposes another rep range, then waits for 3 more sessions after a refusal', () => {
		const r = results.plateau;
		const perf = perfByExercise(r).get('db-bench-press')!;
		const shown = r.sessions
			.map((s, i) => ({
				i,
				at: s.at,
				has: s.suggestions.some(
					(x) => x.reasonKey === 'plateau.range' && x.exerciseId === 'db-bench-press'
				)
			}))
			.filter((x) => x.has);
		expect(shown.length).toBeGreaterThanOrEqual(1);
		for (let k = 1; k < shown.length; k++) {
			const between = perf.filter((p) => p.at >= shown[k - 1].at && p.at < shown[k].at).length;
			expect(between, `sessions between plateau proposals ${k}`).toBeGreaterThanOrEqual(3);
		}
		const idx = [shown[0].i];
		const first = r.sessions[idx[0]].suggestions.find((x) => x.reasonKey === 'plateau.range')!;
		expect(first.exerciseId).toBe('db-bench-press');
		expect(first.field).toBe('reps');
	});
});

describe('shoulder pain', () => {
	it('lowers the exercises of the zone for 14 days', () => {
		const r = results.shoulderPain;
		const pain = r.painAt!;
		const perf = perfByExercise(r);
		let checked = 0;
		r.sessions.forEach((s, i) => {
			if (s.at < pain || s.at - pain >= 14 * DAY) return;
			for (const b of s.plan.blocks) {
				const ex = r.port.byId(b.exerciseId)!;
				if (!zonesOf(ex).includes('shoulder')) continue;
				expect(b.sets[0].rirTarget).toBeGreaterThanOrEqual(3);
				const hist = (perf.get(b.exerciseId) ?? []).filter((p) => p.sessionIdx < i);
				if (!hist.length) continue;
				const last = hist[hist.length - 1];
				if (ex.mode === 'load_reps') {
					const before = idxIn(r.port, b.exerciseId, last.modalLoad);
					const now = idxIn(r.port, b.exerciseId, b.sets[0].load);
					if (before > 0) expect(now, `${b.exerciseId} s${i}`).toBeLessThan(before);
					checked++;
				}
			}
		});
		expect(checked).toBeGreaterThan(0);
	});

	it('flags the caution in the plan checks', () => {
		const r = results.shoulderPain;
		const s = r.sessions.find((x) => x.at >= r.painAt!)!;
		expect(s.plan.checks.some((c) => c.includes('Prudence'))).toBe(true);
	});
});

describe('absence', () => {
	it('resumes at about 90 % of the last loads after 3 weeks away', () => {
		const r = results.vacation;
		const i = r.sessions.findIndex((s) => s.week === 15);
		expect(i).toBeGreaterThan(0);
		const perf = perfByExercise(r);
		let checked = 0;
		for (const b of r.sessions[i].plan.blocks) {
			const ex = r.port.byId(b.exerciseId)!;
			if (ex.mode !== 'load_reps') continue;
			const last = (perf.get(b.exerciseId) ?? []).filter((p) => p.sessionIdx < i).pop();
			if (!last) continue;
			const loads = r.port.achievableLoads(ex);
			const target = r.port.loadKg(last.modalLoad) * 0.9;
			let want = loads[0];
			for (const l of loads) if (r.port.loadKg(l) <= target + 1e-9) want = l;
			expect(loadStr(b.sets[0].load), b.exerciseId).toBe(loadStr(want));
			checked++;
		}
		expect(checked).toBeGreaterThan(0);
		expect(r.sessions[i].plan.checks.some((c) => c.includes('Séance de reprise'))).toBe(true);
	});
});

describe('generation', () => {
	it('fits a 30 minute session in 30 ± 3 minutes, and never goes over', () => {
		let tight = 0;
		for (const key of ['progression', 'capped', 'shoulderPain', 'vacation']) {
			const r = results[key];
			for (const i of [10, 20, 30, 40, 50, 60]) {
				const plan = engine.planSession(r.ctxAt(i), { availableMin: 30, readiness: null });
				expect(plan.estimatedMin, `${key} ${i}`).toBeLessThanOrEqual(30);
				const roomy = engine.planSession(r.ctxAt(i), { availableMin: 45, readiness: null });
				// The weekly volume guard may cap the plan below the time asked: it then says so.
				if (roomy.estimatedMin >= 42) {
					tight++;
					expect(
						Math.abs(plan.estimatedMin - 30),
						`${key} ${i}: ${plan.estimatedMin}`
					).toBeLessThanOrEqual(3);
				} else expect(plan.checks.some((c) => c.includes('~'))).toBe(true);
			}
		}
		expect(tight).toBeGreaterThan(4);
		const cold = engine.planSession(
			{ ...results.progression.ctxAt(0), events: [], now: Date.UTC(2026, 0, 5) },
			{ availableMin: 30, readiness: null }
		);
		expect(Math.abs(cold.estimatedMin - 30)).toBeLessThanOrEqual(3);
	});
});

describe('ordering and safety signals', () => {
	it('puts compound lifts first, never two heavy lifts on one muscle in a row', () => {
		for (const key of Object.keys(results)) {
			for (const s of results[key].sessions) {
				const exs = s.plan.blocks.map((b) => results[key].port.byId(b.exerciseId)!);
				const isComp = (e: (typeof exs)[number]) =>
					!['isolation', 'core_anti_extension', 'core_rotation', 'core_flexion'].includes(
						e.pattern
					);
				const lastComp = exs.map(isComp).lastIndexOf(true);
				const firstIso = exs.map(isComp).indexOf(false);
				if (firstIso >= 0) expect(lastComp, `${key} ${s.sessionId}`).toBeLessThan(firstIso);
				for (let i = 1; i < exs.length; i++) {
					const heavy = (e: (typeof exs)[number]) =>
						isComp(e) &&
						['dumbbell_pair', 'dumbbell_single', 'barbell', 'kettlebell'].includes(e.loadKind);
					if (heavy(exs[i]) && heavy(exs[i - 1]))
						expect(
							exs[i].primary.some((m) => exs[i - 1].primary.includes(m)),
							`${key} ${s.sessionId}`
						).toBe(false);
				}
			}
		}
	});

	it('pairs opposing exercises in supersets for short sessions', () => {
		const r = results.progression;
		const plan = engine.planSession(r.ctxAt(30), { availableMin: 25, readiness: null });
		const paired = plan.blocks.filter((b) => b.supersetWith);
		for (const b of paired) {
			const other = plan.blocks.find((x) => x.blockId === b.supersetWith)!;
			expect(other.supersetWith).toBe(b.blockId);
			expect(other.sets.length).toBe(b.sets.length);
		}
		const long = engine.planSession(r.ctxAt(30), { availableMin: 60, readiness: null });
		expect(long.blocks.every((b) => !b.supersetWith)).toBe(true);
	});

	it('proposes a deload after about 5 weeks and lowers the volume once accepted', () => {
		const r = results.progression;
		const i = r.sessions.findIndex((s) => s.suggestions.some((x) => x.field === 'deload'));
		const anyDeload = r.sessions[i].suggestions.filter((x) => x.field === 'deload');
		expect(i).toBeGreaterThan(0);
		// The 4-week threshold, unless a caution signal (drop, overload) brings it forward (spec 03).
		const bySignal = anyDeload[0].reasonKey.startsWith('deload.signal');
		expect(r.sessions[i].week).toBeGreaterThanOrEqual(bySignal ? 2 : 4);
		const ctx = r.ctxAt(i);
		const weekStart = (anyDeload[0].value as { weekStart: number }).weekStart;
		const accepted = {
			...ctx,
			events: [
				...ctx.events,
				{
					id: 'dd',
					at: ctx.now - 1000,
					v: 1 as const,
					type: 'DeloadDecision' as const,
					payload: { weekStart, decision: 'accepted' as const }
				}
			]
		};
		// Plan inside the deload week (a signal mid-week moves it to the next week).
		const at = Math.max(ctx.now, weekStart + 3_600_000);
		const normal = engine.planSession({ ...ctx, now: at }, { availableMin: 60, readiness: null });
		const light = engine.planSession(
			{ ...accepted, now: at },
			{ availableMin: 60, readiness: null }
		);
		const sets = (p: typeof normal) => p.blocks.reduce((a, b) => a + b.sets.length, 0);
		expect(sets(light)).toBeLessThan(sets(normal));
		expect(light.checks.some((c) => c.includes('allègement'))).toBe(true);
		expect(light.blocks[0].sets[0].rirTarget!).toBeGreaterThanOrEqual(
			normal.blocks[0].sets[0].rirTarget! + 2
		);
	});

	it('suggests an early deload after two innovations of -2 or less in a row', () => {
		const r = results.progression;
		const base = r.ctxAt(11);
		// Rewrite the last 2 sessions of the most trained exercises to show a sharp fall.
		const sets = base.events.filter((e) => e.type === 'SetLogged');
		const byEx = new Map<string, number>();
		for (const e of sets)
			byEx.set(
				(e.payload as { exerciseId: string }).exerciseId,
				(byEx.get((e.payload as { exerciseId: string }).exerciseId) ?? 0) + 1
			);
		const tracked = [...byEx.entries()]
			.filter(([id]) => r.port.byId(id)!.mode === 'load_reps')
			.sort((a, b) => b[1] - a[1])
			.slice(0, 3)
			.map(([id]) => id);
		const lastSessions = new Map<string, string[]>();
		for (const e of sets) {
			const p = e.payload as { exerciseId: string; sessionId: string };
			const arr = lastSessions.get(p.exerciseId) ?? [];
			if (!arr.includes(p.sessionId)) arr.push(p.sessionId);
			lastSessions.set(p.exerciseId, arr);
		}
		const factor = new Map<string, number>();
		for (const id of tracked) {
			const arr = lastSessions.get(id)!;
			factor.set(arr[arr.length - 1], 0.15);
			factor.set(arr[arr.length - 2], 0.4);
		}
		const events = base.events.map((e) => {
			if (e.type !== 'SetLogged') return e;
			const p = e.payload;
			const f = tracked.includes(p.exerciseId) ? factor.get(p.sessionId) : undefined;
			return f
				? {
						...e,
						payload: {
							...p,
							result: {
								...p.result,
								reps: Math.max(1, Math.round((p.result.reps ?? 1) * f)),
								// A real drop comes with a short reserve: a declared "4+" is only a lower bound (spec 03 v3).
								rir: 0
							}
						}
					}
				: e;
		});
		const detail = engine.planSessionDetailed(
			{ ...base, events, now: base.now + DAY },
			{ availableMin: 45, readiness: null }
		);
		const d = detail.suggestions.find((x) => x.field === 'deload');
		expect(d?.reasonKey).toBe('deload.signal.drop');
	});
});
