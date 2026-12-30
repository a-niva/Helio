import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { weekStart } from '$lib/progress/dates';
import { lastSetAt, repriseDue, weeklyRecap } from '$lib/engagement';
import { DAY, EQUIPMENT, NOW, kgLoad, result, sessionEvents } from '../progress/fixtures';

const monday = weekStart(NOW);

const sugg = (
	at: number,
	exerciseId: string,
	reasonKey: string,
	previous: unknown,
	value: unknown
) =>
	({
		id: `g${at}`,
		at,
		v: 1,
		type: 'SuggestionShown',
		payload: { suggestion: { id: `g${at}`, exerciseId, reasonKey, rung: null, previous, value } }
	}) as unknown as HelioEvent;

function journal(): HelioEvent[] {
	const ev: HelioEvent[] = [];
	// Two earlier weeks, then last week: three sessions, goblet squat beats its earlier best.
	ev.push(
		...sessionEvents({
			id: 'a',
			at: monday - 12 * DAY,
			exerciseId: 'goblet-squat',
			sets: [result(10, kgLoad(16))]
		}),
		...sessionEvents({
			id: 'b',
			at: monday - 6 * DAY,
			exerciseId: 'goblet-squat',
			sets: [result(10, kgLoad(20))]
		}),
		...sessionEvents({ id: 'c', at: monday - 5 * DAY, exerciseId: 'push-up', sets: [result(10)] }),
		...sessionEvents({ id: 'd', at: monday - 3 * DAY, exerciseId: 'push-up', sets: [result(10)] })
	);
	ev.push(sugg(monday - 6 * DAY, 'goblet-squat', 'load.up', 16, 20));
	return ev;
}

describe('weeklyRecap', () => {
	it('summarises last week on Monday: sessions, records, coach adjustments', () => {
		const ev = journal();
		const r = weeklyRecap(effectiveSets(ev), ev, EQUIPMENT, NOW);
		expect(r).not.toBeNull();
		expect(r?.sessions).toBe(3);
		expect(r?.records.map((x) => x.exerciseId)).toEqual(['goblet-squat']);
		expect(r?.records[0].value).toBe('20 kg');
		expect(r?.adjustments).toEqual([{ label: 'Charge montée', names: [r?.records[0].name] }]);
		expect(r?.summary).toBe(`3\u00a0séances · 1\u00a0record, ${r?.records[0].name} à 20\u00a0kg`);
	});

	it('names an adjustment once, one exercise per entry', () => {
		const ev = journal();
		ev.push(sugg(monday - 5 * DAY, 'push-up', 'load.up', 0, 2));
		const r = weeklyRecap(effectiveSets(ev), ev, EQUIPMENT, NOW);
		expect(r?.adjustments).toHaveLength(1);
		expect(r?.adjustments[0].names).toHaveLength(2);
	});

	it('is absent on any other day, and when last week was empty', () => {
		const ev = journal();
		expect(weeklyRecap(effectiveSets(ev), ev, EQUIPMENT, NOW + DAY)).toBeNull();
		expect(weeklyRecap(effectiveSets(ev), ev, EQUIPMENT, NOW + 7 * DAY)).toBeNull();
	});
});

describe('repriseDue', () => {
	const ev = sessionEvents({
		id: 'x',
		at: NOW - 12 * DAY,
		exerciseId: 'push-up',
		sets: [result(10)]
	});

	it('is due after 10 days without a set, once per return', () => {
		const last = lastSetAt(ev);
		expect(repriseDue(ev, NOW, null)).toEqual({ due: true, lastAt: last });
		expect(repriseDue(ev, NOW, last).due).toBe(false);
	});

	it('is not due before 10 days, or without history', () => {
		expect(repriseDue(ev, NOW - 4 * DAY, null).due).toBe(false);
		expect(repriseDue([], NOW, null).due).toBe(false);
	});
});
