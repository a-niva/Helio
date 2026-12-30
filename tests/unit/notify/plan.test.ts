import { describe, expect, it } from 'vitest';
import {
	buildReminderPlan,
	habitStarts,
	remindersPaused,
	sessionStarts
} from '../../../src/lib/notify/plan';
import type { HelioEvent } from '../../../src/lib/domain/events';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime();
const started = (t: number): HelioEvent =>
	({
		type: 'SessionStarted',
		at: t,
		payload: { sessionId: String(t), plan: { name: 'x', blocks: [] } }
	}) as unknown as HelioEvent;
const view = { name: 'Corps entier A', durationMin: 44, change: null, deload: false };

describe('buildReminderPlan', () => {
	it('lists the planned days of the next week with the learned hour', () => {
		// 15 Dec 2026 is a Tuesday (1); planned Tuesday and Friday (4)
		const plan = buildReminderPlan({
			now: at(15, 9),
			events: [started(at(10, 19, 0)), started(at(12, 19, 30)), started(at(13, 19, 0))],
			enabled: true,
			days: [1, 4],
			shown: [],
			view
		});
		expect(plan.days.map((d) => d.day)).toEqual(['2026-12-15', '2026-12-18']);
		expect(plan.days[0]).toMatchObject({
			minutes: 19 * 60,
			title: 'Corps entier A · 44 min',
			body: 'La séance est prête quand tu veux.'
		});
		expect(plan.lastSessionDay).toBe('2026-12-13');
		expect(plan.enabled).toBe(true);
	});
	it('has no day when disabled, without planned days or without a view', () => {
		const i = { now: at(15, 9), events: [], days: [1], shown: [], view };
		expect(buildReminderPlan({ ...i, enabled: false, days: [1] }).days).toEqual([]);
		expect(buildReminderPlan({ ...i, enabled: true, days: null }).days).toEqual([]);
		expect(buildReminderPlan({ ...i, enabled: true, view: null }).days).toEqual([]);
	});
	it('defaults to 18 h 30 without session', () => {
		const p = buildReminderPlan({
			now: at(15, 9),
			events: [],
			enabled: true,
			days: [1],
			shown: [],
			view
		});
		expect(p.days[0].minutes).toBe(18 * 60 + 30);
		expect(p.lastSessionDay).toBeNull();
	});
	it('carries the ignored streak and the automatic pause', () => {
		const shown = ['2026-12-09', '2026-12-11', '2026-12-13'].map((day) => ({ day, at: 0 }));
		const events = [started(at(5, 18))];
		expect(
			buildReminderPlan({ now: at(15, 9), events, enabled: true, days: [1], shown, view })
				.ignoredStreak
		).toBe(3);
		expect(remindersPaused(events, shown)).toBe(true);
		expect(remindersPaused([...events, started(at(14, 18))], shown)).toBe(false);
	});
});

describe('buildReminderPlan, alternating sessions', () => {
	const week = [
		{ name: 'Corps entier A', durationMin: 44 },
		{ name: 'Corps entier B', durationMin: 39 },
		{ name: 'Corps entier A', durationMin: 41 }
	];
	const next = { ...week[0], change: 'Plus lourd : Squat gobelet, +2 kg', deload: false };
	// Tuesday 15 Dec; planned Tuesday, Thursday, Saturday
	const input = { now: at(15, 9), enabled: true, days: [1, 3, 5], shown: [], view: next, week };

	it('gives each planned day its own session, the coach line only for the next one', () => {
		const plan = buildReminderPlan({ ...input, events: [] });
		expect(plan.days.map((d) => [d.day, d.title, d.body])).toEqual([
			['2026-12-15', 'Corps entier A · 44\u00a0min', 'Plus lourd : Squat gobelet, +2 kg.'],
			['2026-12-17', 'Corps entier B · 39\u00a0min', 'La séance est prête quand tu veux.'],
			['2026-12-19', 'Corps entier A · 41\u00a0min', 'La séance est prête quand tu veux.']
		]);
	});
	it('gives the next session to the next day once today is done', () => {
		const plan = buildReminderPlan({ ...input, events: [started(at(15, 8))] });
		expect(plan.days.map((d) => [d.day, d.title])).toEqual([
			['2026-12-17', 'Corps entier A · 44\u00a0min'],
			['2026-12-19', 'Corps entier B · 39\u00a0min']
		]);
		expect(plan.days[0].body).toBe('Plus lourd : Squat gobelet, +2 kg.');
	});
});

describe('usual hour', () => {
	it('ignores sessions recorded after the fact: their time of day is made up', () => {
		const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).getTime();
		const started = (id: string, t: number) =>
			({
				id,
				at: t,
				v: 1,
				type: 'SessionStarted',
				payload: {
					sessionId: id,
					readiness: null,
					plan: { sessionId: id, name: 'x', blocks: [], estimatedMin: 30, checks: [] }
				}
			}) as HelioEvent;
		expect(sessionStarts([started('past-a', at(1, 18)), started('b', at(2, 7))])).toHaveLength(2);
		expect(habitStarts([started('past-a', at(1, 18)), started('b', at(2, 7))])).toEqual([at(2, 7)]);
	});
});
