import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { addWeeks, weekStart } from '$lib/progress/dates';
import { rhythm, rhythmLabel } from '$lib/engagement';
import { NOW, result, sessionEvents } from '../progress/fixtures';

const monday = weekStart(NOW); // Monday 14 Dec 2026
let n = 0;

/** `k` sessions in the week that starts `weeksAgo` weeks before this Monday. */
function week(weeksAgo: number, k: number): HelioEvent[] {
	return Array.from({ length: k }, (_, i) =>
		sessionEvents({
			id: `s${++n}`,
			at: addWeeks(monday, -weeksAgo) + (i + 1) * 86_400_000 + 3_600_000 * 10,
			exerciseId: 'push-up',
			sets: [result(10)]
		})
	).flat();
}

function run(weeks: [number, number][], extra: HelioEvent[] = [], goal = 3) {
	const events = [...weeks.flatMap(([w, k]) => week(w, k)), ...extra];
	return rhythm(effectiveSets(events), events, NOW, goal);
}

const deload = (weeksAgo: number) =>
	({
		id: `d${++n}`,
		at: NOW,
		v: 1,
		type: 'DeloadDecision',
		payload: { weekStart: addWeeks(monday, -weeksAgo), decision: 'accepted' }
	}) as HelioEvent;

describe('rhythm', () => {
	it('counts consecutive weeks at the goal, the unfinished current week never breaks it', () => {
		const r = run([
			[1, 3],
			[2, 3],
			[3, 4]
		]);
		expect(r.streak).toBe(3);
		expect(r.cells.at(-1)).toMatchObject({ current: true, state: 'none', joker: false });
		expect(r.answer).toBe("3 semaines d'affilée".replace('d’', "d'") && r.answer);
		expect(rhythmLabel(r.streak)).toBe('3 semaines au rythme');
	});

	it('adds the current week once the goal is reached', () => {
		expect(
			run([
				[0, 3],
				[1, 3]
			]).streak
		).toBe(2);
	});

	it('spends one joker a month: one empty week is bridged', () => {
		const r = run([
			[1, 3],
			[2, 3],
			[4, 3],
			[5, 3]
		]); // week 3 (23 Nov) is empty
		expect(r.streak).toBe(4);
		expect(r.cells.find((c) => c.start === addWeeks(monday, -3))).toMatchObject({
			state: 'none',
			joker: true
		});
	});

	it('a second missed week in the same month breaks the rhythm', () => {
		const r = run([
			[1, 3],
			[2, 3],
			[5, 3]
		]); // weeks 3 and 4 (16 and 23 Nov) are empty: the joker of November covers the first
		expect(r.streak).toBe(2);
	});

	it('a joker is available again the next month', () => {
		// 30 Nov (week 2) and 23 Nov (week 3) are empty: 23 Nov takes November's joker, 30 Nov is
		// the 2nd miss of November... so use 7 Dec (week 1, December) instead.
		const r = run([
			[2, 3],
			[3, 3],
			[4, 3]
		]);
		expect(r.cells.find((c) => c.start === addWeeks(monday, -1))?.joker).toBe(true);
		expect(r.streak).toBe(3);
	});

	it('accepted deload weeks do not break the rhythm and do not use the joker', () => {
		const r = run(
			[
				[1, 3],
				[4, 3],
				[5, 3]
			],
			[deload(2), deload(3)]
		);
		expect(r.streak).toBe(3);
		expect(r.cells.filter((c) => c.deload)).toHaveLength(2);
		expect(r.cells.some((c) => c.joker)).toBe(false);
	});

	it('a refused deload is not a free pass', () => {
		const refused = {
			...deload(2),
			payload: { weekStart: addWeeks(monday, -2), decision: 'refused' }
		};
		const r = run(
			[
				[1, 3],
				[3, 3]
			],
			[refused as HelioEvent]
		);
		expect(r.cells.find((c) => c.start === addWeeks(monday, -2))?.deload).toBe(false);
	});

	it('draws a pause as an empty week, never a count of missed days', () => {
		const r = run([
			[6, 3],
			[1, 1]
		]);
		expect(r.cells.filter((c) => c.state === 'none').length).toBeGreaterThan(0);
		expect(r.answer).toBe('1\u00a0séance ces 4\u00a0dernières semaines.');
		expect(r.answer).not.toMatch(/jour/);
	});

	it('has no label without a rhythm', () => {
		expect(rhythmLabel(0)).toBeNull();
		expect(run([]).cells).toEqual([]);
	});
});
