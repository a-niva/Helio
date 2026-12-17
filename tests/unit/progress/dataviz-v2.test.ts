import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { deloadWeeks } from '$lib/engagement/rhythm';
import {
	coachDecisionsByDay,
	coachTrust,
	muscleWeeks,
	type BalanceRow,
	stableSince,
	stallRows,
	deltaFigure,
	exerciseSeries,
	seriesChartPoints,
	weekStart
} from '$lib/progress';
import { splitOnPause } from '$lib/ui/chart';
import { DAY, EQUIPMENT, NOW, SETTINGS, kgLoad, result, sessionEvents } from './fixtures';

describe('full history', () => {
	it('keeps 120 sessions when uncapped and detects the pause', async () => {
		const { EXERCISES } = await import('$lib/catalog');
		const events = Array.from({ length: 120 }, (_, i) => {
			// 21 days of pause after the 60th session
			const at = NOW - (400 - i * 3 - (i >= 60 ? 21 : 0)) * DAY;
			return sessionEvents({
				id: `s${i}`,
				at,
				exerciseId: 'goblet-squat',
				sets: [result(10 + (i % 3), kgLoad(14 + Math.floor(i / 20)))]
			});
		}).flat();
		const ctx = { now: NOW, events, catalog: EXERCISES, equipment: EQUIPMENT, settings: SETTINGS };
		const sets = effectiveSets(events);
		const s = exerciseSeries(ctx, 'goblet-squat', {
			sets,
			recordSessions: new Set(),
			maxPoints: Infinity
		})!;
		expect(s.points).toHaveLength(120);
		expect(
			exerciseSeries(ctx, 'goblet-squat', { sets, recordSessions: new Set() })!.points
		).toHaveLength(12);
		const pts = seriesChartPoints(s, new Map());
		const split = splitOnPause(pts.map((p) => p.at));
		expect(split.segments).toEqual([
			[0, 59],
			[60, 119]
		]);
		expect(split.pauses.get(60)).toBe(24);
	});
});

describe('deload weeks export', () => {
	const dec = (weekStartAt: number, decision: string) =>
		({
			id: `d${weekStartAt}${decision}`,
			at: weekStartAt,
			v: 1,
			type: 'DeloadDecision',
			payload: { weekStart: weekStartAt, decision }
		}) as unknown as HelioEvent;
	it('lists the local Monday of accepted deloads only', () => {
		const mon = weekStart(NOW);
		const weeks = deloadWeeks([
			dec(mon + 2 * DAY, 'accepted'),
			dec(mon - 7 * DAY, 'refused'),
			dec(mon - 14 * DAY, 'postponed')
		]);
		expect([...weeks]).toEqual([mon]);
	});
});

describe('coach decisions by day', () => {
	const mk = (type: string, at: number, payload: unknown) =>
		({ id: `${type}${at}`, at, v: 1, type, payload }) as unknown as HelioEvent;
	const sugg = (id: string, ex: string | null, at: number, kg: number) =>
		mk('SuggestionShown', at, {
			suggestion: {
				id,
				exerciseId: ex,
				sessionId: null,
				field: 'load',
				value: kgLoad(kg),
				previous: kgLoad(kg - 2),
				reasonKey: 'k',
				reason: 'r',
				data: [],
				confidence: 3,
				rung: null,
				engineVersion: '1'
			}
		});
	it('labels the resolved decisions of one exercise by day', () => {
		const d1 = NOW - 10 * DAY;
		const d2 = NOW - 3 * DAY;
		const events = [
			sugg('a', 'goblet-squat', d1, 16),
			mk('SuggestionResolved', d1 + 1000, {
				suggestionId: 'a',
				outcome: 'accepted',
				finalValue: kgLoad(16)
			}),
			sugg('b', 'goblet-squat', d2, 18),
			mk('SuggestionResolved', d2 + 1000, {
				suggestionId: 'b',
				outcome: 'refused',
				finalValue: kgLoad(16)
			}),
			sugg('c', 'push-up', d2, 18),
			mk('SuggestionResolved', d2 + 1000, {
				suggestionId: 'c',
				outcome: 'accepted',
				finalValue: null
			}),
			sugg('d', 'goblet-squat', NOW - DAY, 20)
		];
		const m = coachDecisionsByDay(events, EQUIPMENT, 'goblet-squat');
		expect(m.size).toBe(2);
		const texts = [...m.values()];
		expect(texts[1]).toMatch(/^Coach\u00a0: charge .+ \(accepté\)$/);
		expect(texts[0]).toMatch(/\(refusé\)$/);
		expect(coachDecisionsByDay(events, EQUIPMENT, 'push-up').size).toBe(1);
	});
});

describe('what stalls', () => {
	const pt = (week: number, y: number) => ({ at: week * 7 * DAY, y });
	it('computes the weeks since the value last moved', () => {
		expect(stableSince([pt(0, 20), pt(1, 22), pt(2, 24), pt(3, 24), pt(4, 24), pt(6, 24.2)])).toBe(
			4
		);
	});
	it('stays silent when the flat spell is too short or the value is moving', () => {
		expect(stableSince([pt(0, 20), pt(1, 22), pt(2, 24), pt(3, 24)])).toBeNull();
		expect(stableSince([pt(0, 20), pt(1, 21), pt(2, 22), pt(3, 23), pt(4, 24)])).toBeNull();
		expect(stableSince([pt(0, 24), pt(0.5, 24), pt(1, 24)])).toBeNull();
		expect(stableSince([])).toBeNull();
	});
	it('writes the change in the exercise unit', () => {
		expect(deltaFigure(4, 'kg')).toBe('+4\u00a0kg');
		expect(deltaFigure(-2, 'reps')).toBe('−2\u00a0reps');
		expect(deltaFigure(0, 's')).toBe('0\u00a0s');
		expect(deltaFigure(1.5, 'kg')).toBe('+1,5\u00a0kg');
		expect(deltaFigure(null, 'kg')).toBe('—');
	});
	const series = (id: string, unit: string, ys: number[], gapWeeks = 1) => ({
		exerciseId: id,
		name: id,
		unit,
		points: ys.map((y, i) => ({
			sessionId: `${id}${i}`,
			at: NOW - (ys.length - i) * gapWeeks * 7 * DAY,
			label: '',
			y,
			low: y,
			high: y,
			record: false
		}))
	});
	it('ranks stalling exercises first (period change first to last), single sessions last', () => {
		const list = [
			series('squat', 'kg', [14, 16, 18, 20, 22]),
			series('pushup', 'reps', [10, 10, 10, 10, 10]),
			series('row', 'kg', [12]),
			series('plank', 's', [60, 50, 45, 40])
		];
		const rows = stallRows(list, -Infinity);
		expect(rows.map((r) => r.exerciseId)).toEqual(['plank', 'pushup', 'squat', 'row']);
		expect(rows.map((r) => r.figure)).toEqual(['−20\u00a0s', '0\u00a0reps', '+8\u00a0kg', '—']);
		expect(rows[1].stableWeeks).toBe(4);
		expect(rows[2].stableWeeks).toBeNull();
	});
	it('measures the change inside the period only', () => {
		const rows = stallRows([series('squat', 'kg', [14, 16, 18, 20, 22])], NOW - 2.5 * 7 * DAY);
		expect(rows[0].values).toEqual([20, 22]);
		expect(rows[0].figure).toBe('+2\u00a0kg');
	});
});

describe('coach trust curve', () => {
	it('gives the cumulative share of kept suggestions, in order of resolution', () => {
		const mk = (type: string, at: number, payload: unknown) =>
			({ id: `${type}${at}`, at, v: 1, type, payload }) as unknown as HelioEvent;
		const out = ['accepted', 'refused', 'accepted', 'accepted', 'modified'] as const;
		const events = out.flatMap((o, i) => [
			mk('SuggestionShown', NOW - (20 - i) * DAY, {
				suggestion: { id: `s${i}`, exerciseId: null }
			}),
			mk('SuggestionResolved', NOW - (20 - i) * DAY + 1, {
				suggestionId: `s${i}`,
				outcome: o,
				finalValue: null
			})
		]);
		const t = coachTrust(events);
		expect(t.running.map((v) => Math.round(v))).toEqual([100, 50, 67, 75, 60]);
		expect(coachTrust(events, NOW - 18 * DAY).running).toHaveLength(3);
		expect(coachTrust([]).running).toEqual([]);
	});
});

describe('balance drill-down', () => {
	const row: BalanceRow = {
		muscle: 'chest',
		label: 'Pectoraux',
		index: 1,
		target: 6,
		weeks: [4, 7, 12, 0],
		under: 2,
		avg: 5.8,
		upper: 9,
		below: true
	};
	it('gives each week with its reading against the target zone', () => {
		const starts = [0, 1, 2, 3].map((i) => weekStart(NOW) - (4 - i) * 7 * DAY);
		const m = muscleWeeks(row, starts);
		expect(m.weeks.map((w) => w.sets)).toEqual([4, 7, 12, 0]);
		expect(m.weeks[0].text).toMatch(/^Semaine du .+\u00a0: 4\u00a0séries, sous la cible$/);
		expect(m.weeks[1].text).toMatch(/7\u00a0séries$/);
		expect(m.weeks[2].text).toMatch(/, au-dessus$/);
		expect([m.target, m.upper, m.max]).toEqual([6, 9, 12]);
	});
	it('keeps the whole target zone in the scale when every week is low', () => {
		expect(muscleWeeks({ ...row, weeks: [1, 2] }, [0, 1]).max).toBe(9);
	});
});
