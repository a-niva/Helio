import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { deloadWeeks } from '$lib/engagement/rhythm';
import { coachDecisionsByDay, exerciseSeries, seriesChartPoints, weekStart } from '$lib/progress';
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
		expect(texts[1]).toMatch(/^Coach\u00a0: .+ \(accepté\)$/);
		expect(texts[0]).toMatch(/\(refusé\)$/);
		expect(coachDecisionsByDay(events, EQUIPMENT, 'push-up').size).toBe(1);
	});
});
