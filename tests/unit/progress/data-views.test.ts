import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import {
	addMonths,
	balance,
	buildHistory,
	calendarMonth,
	coachTrust,
	monthGrid,
	monthStart,
	muscleExercises,
	periodSince,
	periodWeeks,
	seriesChartPoints,
	seriesFigure,
	sessionDetails,
	weekStart
} from '$lib/progress';
import {
	DAY,
	EQUIPMENT,
	NOW,
	kgLoad,
	resolved,
	result,
	sessionEvents,
	suggestion
} from './fixtures';

const pushups = (id: string, at: number, reps: number[]) =>
	sessionEvents({ id, at, exerciseId: 'push-up', sets: reps.map((r) => result(r)) });
const squats = (id: string, at: number, kg: number, reps: number[]) =>
	sessionEvents({
		id,
		at,
		exerciseId: 'goblet-squat',
		sets: reps.map((r) => result(r, kgLoad(kg)))
	});

describe('monthGrid', () => {
	it('starts on Monday and covers whole weeks', () => {
		// December 2026: Tuesday 1st to Thursday 31st
		const g = monthGrid(NOW);
		expect(g).toHaveLength(5);
		expect(new Date(g[0][0]).getDate()).toBe(30); // Monday 30 November
		expect(new Date(g[0][1]).getDate()).toBe(1);
		expect(g.every((w) => w.length === 7)).toBe(true);
		expect(new Date(g[4][6]).getDate()).toBe(3); // Sunday 3 January
		// February 2021 starts on a Monday and fits in 4 weeks
		expect(monthGrid(new Date(2021, 1, 10).getTime())).toHaveLength(4);
	});
	it('moves by months', () => {
		expect(new Date(addMonths(NOW, -1)).getMonth()).toBe(10);
		expect(new Date(addMonths(NOW, 1)).getFullYear()).toBe(2027);
		expect(new Date(monthStart(NOW)).getDate()).toBe(1);
	});
});

describe('calendarMonth', () => {
	const ev = [
		...pushups('a', new Date(2026, 11, 1, 18).getTime(), [10, 9]),
		...pushups('b', new Date(2026, 11, 3, 18).getTime(), [12]),
		...pushups('c', new Date(2026, 11, 8, 18).getTime(), [8])
	];
	const sessions = buildHistory(ev, EQUIPMENT);

	it('marks sessions, records, today and planned days to come', () => {
		const m = calendarMonth({ at: NOW, now: NOW, sessions, plannedDays: [0, 2, 4], goal: 2 });
		const days = m.weeks.flat();
		const day = (d: number) => days.find((x) => x.inMonth && x.day === d)!;
		expect(day(1).state).toBe('done');
		expect(day(3).state).toBe('record');
		expect(day(2).state).toBe('none');
		expect(day(14).today).toBe(true);
		expect(day(14).planned).toBe(false); // today is not « to come »
		expect(day(16).planned).toBe(true); // Wednesday
		expect(day(17).planned).toBe(false); // Thursday
		expect(day(9).planned).toBe(false); // past
		expect(day(3).label).toBe('jeudi 3 décembre, Corps entier A, record');
		expect(day(16).label).toBe('mercredi 16 décembre, séance prévue');
	});

	it('sums the month: sessions, records, weeks at the rhythm', () => {
		const m = calendarMonth({ at: NOW, now: NOW, sessions, goal: 2 });
		expect(m.summary).toMatchObject({ sessions: 3, records: 1, weeksMet: 1, weeksTotal: 2 });
		expect(m.summary.text).toBe('3\u00a0séances · 1\u00a0record · 1/2\u00a0semaines au rythme');
		expect(m.title).toBe('décembre 2026');
	});

	it('counts the current week only once its goal is reached', () => {
		const running = [...ev, ...pushups('d', NOW - 3_600_000, [8])];
		const hist = buildHistory(running, EQUIPMENT);
		const open = calendarMonth({ at: NOW, now: NOW, sessions: hist, goal: 2 });
		expect(open.summary).toMatchObject({ weeksMet: 1, weeksTotal: 2 });
		const met = calendarMonth({ at: NOW, now: NOW, sessions: hist, goal: 1 });
		expect(met.summary).toMatchObject({ weeksMet: 3, weeksTotal: 3 });
	});

	it('says nothing about weeks when only the unfinished one has started', () => {
		const monday = new Date(2026, 5, 1, 9).getTime(); // 1 June 2026 is a Monday
		const m = calendarMonth({ at: monday, now: monday, sessions: [], goal: 2 });
		expect(m.summary.text).toBe('0\u00a0séances · 0\u00a0records');
	});
});

describe('periods', () => {
	it('gives the start of each period', () => {
		expect(periodSince('all', NOW)).toBe(-Infinity);
		expect(periodSince('4w', NOW)).toBe(new Date(2026, 10, 16).getTime());
		expect(periodSince('3m', NOW)).toBe(new Date(2026, 8, 14).getTime());
		expect(periodWeeks('4w', NOW, null)).toBe(4);
		expect(periodWeeks('3m', NOW, null)).toBe(13);
		expect(periodWeeks('all', NOW, weekStart(NOW) - 6 * 7 * DAY)).toBe(6);
	});
});

describe('balance on means', () => {
	it('counts muscles whose mean reaches the target, and names the farthest', () => {
		const monday = weekStart(NOW);
		const ev = [];
		for (let w = 1; w <= 4; w++) {
			const at = monday - w * 7 * DAY + 2 * DAY + 3_600_000 * 10;
			ev.push(...pushups(`p${w}`, at, [10, 10, 10, 10, 10, 10, 10, 10]));
		}
		const b = balance(effectiveSets(ev), NOW, 'intermediate');
		const chest = b.rows.find((r) => r.muscle === 'chest')!;
		expect(chest).toMatchObject({ avg: 8, target: 8, upper: 12, below: false });
		expect(b.inTarget).toBe(1);
		expect(b.headline).toContain('muscles sous la cible');
		const b2 = balance(effectiveSets(ev), NOW, 'intermediate', 2);
		expect(b2.weekStarts).toHaveLength(2);
	});
	it('lists the exercises that count for a muscle', () => {
		const ev = [...pushups('a', NOW - 2 * DAY, [10, 10]), ...squats('b', NOW - DAY, 16, [10])];
		const list = muscleExercises(effectiveSets(ev), 'chest', -Infinity);
		expect(list).toEqual([{ exerciseId: 'push-up', name: expect.any(String), sets: 2 }]);
		expect(muscleExercises(effectiveSets(ev), 'chest', NOW)).toEqual([]);
	});
});

describe('coach trust over a period', () => {
	it('keeps only suggestions resolved since the start, most recent first', () => {
		const ev = [
			suggestion('1', 'goblet-squat'),
			suggestion('2', 'push-up'),
			resolved('1', 'accepted', NOW - 40 * DAY),
			resolved('2', 'modified', NOW - DAY)
		];
		expect(coachTrust(ev).total).toBe(2);
		const t = coachTrust(ev, NOW - 28 * DAY);
		expect(t).toMatchObject({ accepted: 0, modified: 1, total: 1 });
		expect(coachTrust(ev).recent.map((r) => r.id)).toEqual(['2', '1']);
		expect(coachTrust(ev).recent[0].outcome).toBe('modified');
	});
});

describe('chart data', () => {
	it('describes each session for the tooltip', () => {
		const ev = squats('s', NOW - DAY, 22, [13, 12, 11]);
		const d = sessionDetails(effectiveSets(ev), EQUIPMENT);
		expect(d.get('s')).toBe('22 kg × 13 · 12 · 11 · 2 en réserve');
		const pts = seriesChartPoints(
			{
				points: [
					{ sessionId: 's', at: 1, label: '12 déc.', y: 30, low: 28, high: 31, record: true }
				]
			},
			d
		);
		expect(pts[0]).toMatchObject({ id: 's', date: '12 déc.', record: true, detail: d.get('s') });
	});
	it('gives the signed change of the period', () => {
		expect(seriesFigure([{ y: 14 }, { y: 20 }], 'kg')).toBe('+6 kg');
		expect(seriesFigure([{ y: 12 }, { y: 10.5 }], 'reps')).toBe('−1,5 reps');
		expect(seriesFigure([{ y: 20 }, { y: 20 }], 'kg')).toBe('20 kg');
		expect(seriesFigure([{ y: 9 }], 's')).toBe('9 s');
		expect(seriesFigure([], 'kg')).toBe('—');
	});
});
