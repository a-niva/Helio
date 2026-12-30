import { describe, expect, it } from 'vitest';
import type { HelioEvent } from '$lib/domain';
import { buildReminderPlan } from '$lib/notify/plan';
import { trainingEvents, trainingOf } from '$lib/settings';
import { journal, MONDAY } from '../helpers/journal';

const view = { name: 'Corps entier A', durationMin: 44, change: null, deload: false };
const firstDay = (events: HelioEvent[]) =>
	buildReminderPlan({
		now: MONDAY + 60_000,
		events,
		enabled: true,
		days: [0, 2, 4],
		shown: [],
		view
	}).days[0]?.day;

describe('reminder of the day', () => {
	it('stays when the only work today is too little to count', () => {
		const abandoned = journal(MONDAY);
		abandoned.planned('a', 2).abandon('a');
		const short = journal(MONDAY);
		short.free('s', 2).end('s');
		for (const j of [abandoned, short]) expect(firstDay(j.events)).toBe('2026-12-14');
	});

	it('goes once today holds a session, finished or running', () => {
		const done = journal(MONDAY);
		done.planned('a', 8).end('a');
		const running = journal(MONDAY);
		running.planned('r', 1);
		for (const j of [done, running]) expect(firstDay(j.events)).toBe('2026-12-16');
	});
});

describe('training profile', () => {
	it('leaves the weekly frequency alone when the days do not change', () => {
		const profile = {
			goal: 'fitness' as const,
			experience: 'beginner' as const,
			sessionsPerWeek: 4,
			sessionMinutes: 45 as const,
			bodyKg: 72
		};
		const before = trainingOf(profile, []);
		const events = trainingEvents(profile, before, { ...before, minutes: 30 });
		expect(events).toEqual([
			{ type: 'ProfileSet', payload: { profile: { ...profile, sessionMinutes: 30 } } }
		]);
	});
});
