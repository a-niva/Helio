import { describe, expect, it } from 'vitest';
import { currentProfile, currentSettings } from '$lib/db';
import type { HelioEvent, NewEvent, Profile } from '$lib/domain';
import type { WeekDay } from '$lib/domain/ext-l11';
import {
	adjustDays,
	preferredDays,
	toggleTrainingDay,
	trainingConsequence,
	trainingEvents,
	trainingOf,
	trainingSummary
} from '$lib/settings';

const profile: Profile = {
	goal: 'fitness',
	experience: 'beginner',
	sessionsPerWeek: 3,
	sessionMinutes: 45,
	bodyKg: 72
};
const stored = (events: NewEvent[]): HelioEvent[] =>
	events.map((e, i) => ({ ...e, id: String(i), at: i, v: 1 }) as HelioEvent);
const base = stored([
	{ type: 'ProfileSet', payload: { profile } },
	{ type: 'SettingChanged', payload: { key: 'engagement.days', value: [0, 2, 4] } }
]);

const minGap = (days: WeekDay[]) =>
	Math.min(...days.map((d, i) => (days[(i + 1) % days.length] - d + 7) % 7 || 7));

describe('adjustDays', () => {
	it('keeps the days when the count matches', () => {
		expect(adjustDays([0, 2, 4], 3)).toEqual([0, 2, 4]);
	});
	it('removes days, keeping the most spread out ones', () => {
		expect(adjustDays([0, 2, 4], 2)).toEqual([0, 4]);
		expect(adjustDays([0, 1, 2, 3], 2)).toEqual([0, 3]);
		expect(adjustDays([5, 6], 1)).toEqual([5]);
	});
	it('adds days without dropping current ones', () => {
		const out = adjustDays([0, 2, 4], 4);
		expect(out).toEqual(expect.arrayContaining([0, 2, 4]));
		expect(out).toHaveLength(4);
		expect(adjustDays([0], 2)).toEqual([0, 3]);
	});
	it('spreads from nothing and clamps to 1..6', () => {
		expect(minGap(adjustDays([], 3))).toBe(2);
		expect(adjustDays([0, 2, 4], 0)).toHaveLength(1);
		expect(adjustDays([], 9)).toHaveLength(6);
	});
	it('ignores order and duplicates', () => {
		expect(adjustDays([4, 0, 2, 0], 2)).toEqual(adjustDays([0, 2, 4], 2));
	});
});

describe('toggleTrainingDay', () => {
	it('adds and removes a day', () => {
		expect(toggleTrainingDay([0, 4], 2)).toEqual([0, 2, 4]);
		expect(toggleTrainingDay([0, 2, 4], 2)).toEqual([0, 4]);
	});
	it('keeps at least one day and at most six', () => {
		expect(toggleTrainingDay([3], 3)).toEqual([3]);
		expect(toggleTrainingDay([0, 1, 2, 3, 4, 5], 6)).toEqual([0, 1, 2, 3, 4, 5]);
	});
});

describe('texts', () => {
	it('names the split from the number of days', () => {
		expect(trainingConsequence(3)).toBe('3\u00a0séances par semaine · Corps entier A / B');
		expect(trainingConsequence(1)).toBe('1\u00a0séance par semaine · Corps entier A / B');
		expect(trainingConsequence(4)).toBe('4\u00a0séances par semaine · Haut / Bas');
	});
	it('summarises days and duration', () => {
		expect(trainingSummary([0, 2, 4], 45)).toBe('Lun., mer., ven. · 45\u00a0min');
		expect(trainingSummary([5], 20)).toBe('Sam. · 20\u00a0min');
	});
});

describe('trainingOf', () => {
	it('reads the profile and the stored days', () => {
		expect(trainingOf(profile, base)).toEqual({
			goal: 'fitness',
			experience: 'beginner',
			minutes: 45,
			days: [0, 2, 4]
		});
	});
	it('falls back to the default days', () => {
		expect(trainingOf(profile, []).days).toEqual([0, 2, 4]);
	});
});

describe('trainingEvents', () => {
	const before = trainingOf(profile, base);
	const apply = (events: NewEvent[]) => [...base, ...stored(events)];

	it('writes nothing when nothing changes', () => {
		expect(trainingEvents(profile, before, { ...before })).toEqual([]);
	});
	it('writes profile, days and weekly goal when the day count changes', () => {
		const ev = trainingEvents(profile, before, { ...before, days: [0, 1, 3, 4] });
		const all = apply(ev);
		expect(currentProfile(all)).toEqual({ ...profile, sessionsPerWeek: 4 });
		expect(preferredDays(all)).toEqual([0, 1, 3, 4]);
		expect(currentSettings(all).engagement.weeklyGoal).toBe(4);
	});
	it('writes only the days when the count stays the same', () => {
		expect(trainingEvents(profile, before, { ...before, days: [1, 3, 5] })).toEqual([
			{ type: 'SettingChanged', payload: { key: 'engagement.days', value: [1, 3, 5] } }
		]);
	});
	it('writes only the profile for duration, goal or experience', () => {
		const next = { ...before, minutes: 30, goal: 'strength', experience: 'advanced' } as const;
		expect(trainingEvents(profile, before, next)).toEqual([
			{
				type: 'ProfileSet',
				payload: {
					profile: { ...profile, sessionMinutes: 30, goal: 'strength', experience: 'advanced' }
				}
			}
		]);
	});
});
