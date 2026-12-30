import { describe, expect, it } from 'vitest';
import type { WeekCell } from '$lib/today';
import { doneByDay, weekPlanRows } from '$lib/today/week-plan';
import { DAY, journal, MONDAY } from '../helpers/journal';

const cells = (today: number, done: number[] = []) =>
	Array.from({ length: 7 }, (_, day) => ({
		day,
		done: done.includes(day),
		today: day === today
	})) as WeekCell[];

describe('typical week on Plan', () => {
	it('gives the next session to the next open day, not to Monday', () => {
		const rows = weekPlanRows([0, 2, 4], cells(1, [0]), ['B', 'A', 'B2']);
		expect(rows.map((r) => [r.day, r.plan, r.status])).toEqual([
			[0, null, 'done'],
			[2, 'B', 'next'],
			[4, 'A', 'later']
		]);
	});

	it('names the session really done on a day, not a forecast', () => {
		const j = journal(MONDAY);
		j.planned('a', 8, 'Corps entier A').end('a');
		j.at(MONDAY + DAY);
		j.free('short', 2).end('short');
		expect([...doneByDay(j.events, MONDAY + DAY)]).toEqual([
			[0, { sessionId: 'a', name: 'Corps entier A' }]
		]);
	});

	it('keeps today as the next one while it is open', () => {
		const rows = weekPlanRows([0, 2, 4], cells(2, [0]), ['B', 'A', 'B2']);
		expect(rows[1]).toMatchObject({ day: 2, plan: 'B', status: 'next' });
	});

	it('marks a passed open day without reproach, and plans it for next week', () => {
		const rows = weekPlanRows([0, 2, 4], cells(3), ['A', 'B', 'A2']);
		expect(rows.map((r) => [r.plan, r.status])).toEqual([
			['B', 'later'],
			['A2', 'later'],
			['A', 'next']
		]);
	});
});
