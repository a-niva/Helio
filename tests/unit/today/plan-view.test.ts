import { describe, expect, it } from 'vitest';
import type { Profile } from '$lib/domain';
import { journal } from '../helpers/journal';
import { acceptFrequencyEvents, cycleView, frequencyProposal } from '$lib/today';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 14, 18).getTime();
/** A planned session of one set, ended `daysAgo` days before NOW. */
const ended = (daysAgo: number, i: number) =>
	journal(NOW - daysAgo * DAY)
		.planned(`s${i}`, 1)
		.end(`s${i}`).events;

describe('cycleView', () => {
	it('marks done, current, upcoming weeks and a hatched deload week', () => {
		const c = cycleView({ active: false, weeksSince: 2, threshold: 5 });
		expect(c.week).toBe(3);
		expect(c.cells).toEqual(['done', 'done', 'now', 'todo', 'todo', 'light']);
	});
	it('shows the deload week as current', () => {
		const c = cycleView({ active: true, weeksSince: 5, threshold: 5 });
		expect(c.week).toBeNull();
		expect(c.cells.slice(0, 5)).toEqual(Array(5).fill('done'));
	});
	it('keeps counting past the cycle, every training week done', () => {
		const c = cycleView({ active: false, weeksSince: 9, threshold: 4 });
		expect(c.week).toBe(10);
		expect(c.cells).toEqual(['done', 'done', 'done', 'done', 'light']);
	});
});

describe('frequencyProposal', () => {
	it('proposes a lower frequency when practice is 2 a week for a goal of 3', () => {
		const ev = [1, 4, 8, 11, 15, 18].flatMap(ended);
		expect(frequencyProposal(ev, NOW, 3)).toEqual({ from: 3, to: 2, done: 6 });
	});
	it('proposes a higher frequency', () => {
		const ev = Array.from({ length: 12 }, (_, i) => ended(i * 1.7 + 0.5, i)).flat();
		expect(frequencyProposal(ev, NOW, 3)?.to).toBe(4);
	});
	it('stays silent when practice matches, or when there is too little data', () => {
		expect(frequencyProposal([1, 8, 15].flatMap(ended), NOW, 1)).toBeNull();
		expect(frequencyProposal([1, 8].flatMap(ended), NOW, 3)).toBeNull();
	});
	it('ignores sessions older than 3 weeks', () => {
		expect(frequencyProposal([30, 33, 40, 44].flatMap(ended), NOW, 3)).toBeNull();
	});
});

describe('acceptFrequencyEvents', () => {
	it('writes the profile with the new frequency, other fields untouched', () => {
		const p: Profile = {
			goal: 'hypertrophy',
			experience: 'beginner',
			sessionsPerWeek: 3,
			sessionMinutes: 45,
			bodyKg: null
		};
		const [e] = acceptFrequencyEvents(p, 2);
		expect(e).toEqual({ type: 'ProfileSet', payload: { profile: { ...p, sessionsPerWeek: 2 } } });
	});
});

describe('acceptFrequencyEvents with training days', () => {
	const p: Profile = {
		goal: 'hypertrophy',
		experience: 'beginner',
		sessionsPerWeek: 3,
		sessionMinutes: 45,
		bodyKg: null
	};
	const days = (value: number[]) => ({
		type: 'SettingChanged',
		payload: { key: 'engagement.days', value }
	});

	it('also writes days adjusted to the new frequency', () => {
		expect(acceptFrequencyEvents(p, 2, [0, 2, 4])).toContainEqual(days([0, 4]));
	});
	it('adjusts the default days when none were stored', () => {
		expect(acceptFrequencyEvents(p, 2, null)).toContainEqual(days([0, 4]));
	});
	it('leaves days alone when they are not passed', () => {
		expect(acceptFrequencyEvents(p, 2)).toHaveLength(2);
	});
});
