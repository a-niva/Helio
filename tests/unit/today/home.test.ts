import { describe, expect, it } from 'vitest';
import type { HelioEvent, SessionPlan } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { defaultAnswers, draftToEquipment, onboardingEvents, toProfile } from '$lib/settings';
import { buildToday, planDiffText, type TodayInput } from '$lib/today';
import { DAY, MONDAY, journal } from '../helpers/journal';

const WEDNESDAY = MONDAY + 2 * DAY;
const THURSDAY = MONDAY + 3 * DAY;

function input(now: number, history: HelioEvent[] = []): TodayInput {
	const a = defaultAnswers();
	a.equipment.dumbbells.on = true;
	a.equipment.bench.on = true;
	const onboarding = onboardingEvents(a).map(
		(e, i) => ({ ...e, id: `o${i}`, at: MONDAY - 7 * DAY + i, v: 1 }) as HelioEvent
	);
	return {
		now,
		events: [...onboarding, ...history],
		equipment: draftToEquipment(a.equipment),
		settings: DEFAULT_SETTINGS,
		profile: { ...toProfile(a), sessionMinutes: 45 },
		readiness: null
	};
}

describe('done for today', () => {
	it('replaces the start card once a session of the day is over', () => {
		const h = journal(MONDAY).planned('a', 8).end('a').events;
		const v = buildToday(input(MONDAY + 3_600_000, h));
		expect(v.state).toMatchObject({
			kind: 'done',
			sets: 8,
			name: 'Corps entier A',
			nextDay: 'mercredi'
		});
	});

	it('gives the start card back on « s’entraîner encore »', () => {
		const h = journal(MONDAY).planned('a', 8).end('a').events;
		const v = buildToday({ ...input(MONDAY + 3_600_000, h), trainAnyway: true });
		expect(v.state.kind).toBe('plan');
	});

	it('does not close the day on a short free session', () => {
		const h = journal(MONDAY).free('s', 3).end('s').events;
		expect(buildToday(input(MONDAY + 3_600_000, h)).state.kind).toBe('plan');
	});

	it('closes a rest day too', () => {
		const h = journal(MONDAY + DAY)
			.free('f', 8)
			.end('f').events;
		expect(buildToday(input(MONDAY + DAY + 3_600_000, h)).state.kind).toBe('done');
	});
});

describe('rest day after an open planned day', () => {
	it('offers today instead', () => {
		const h = journal(MONDAY).planned('a', 8).end('a').events;
		const v = buildToday(input(THURSDAY, h));
		expect(v.state).toMatchObject({ kind: 'rest', catchUp: true });
	});

	it('never points at a planned day from before the plan existed', () => {
		const i = input(THURSDAY);
		const events = i.events.map((e) => ({ ...e, at: THURSDAY - 60_000 }));
		expect(buildToday({ ...i, events }).state).toMatchObject({ kind: 'rest', catchUp: false });
	});

	it('stays a plain rest day when the planned days are covered', () => {
		const h = journal(MONDAY)
			.planned('a', 8)
			.end('a')
			.at(WEDNESDAY)
			.planned('b', 8)
			.end('b').events;
		expect(buildToday(input(THURSDAY, h)).state).toMatchObject({ kind: 'rest', catchUp: false });
	});
});

describe('what a free session changed', () => {
	it('says so while it is recent', () => {
		const h = journal(MONDAY)
			.planned('a', 8)
			.end('a')
			.at(MONDAY + DAY)
			.free('f', 5)
			.end('f').events;
		const v = buildToday(input(MONDAY + DAY + 3_600_000, h));
		expect(v.adjustment).toMatch(/séance libre/);
	});

	it('stays silent without a free session, or days later', () => {
		const planned = journal(MONDAY).planned('a', 8).end('a').events;
		expect(buildToday(input(MONDAY + DAY, planned)).adjustment).toBeNull();
		const old = journal(MONDAY).free('f', 5).end('f').events;
		expect(buildToday(input(MONDAY + 5 * DAY, old)).adjustment).toBeNull();
	});

	it('names the swap, else the set difference, else that nothing moved', () => {
		const plan = (...blocks: [string, number][]) =>
			({
				blocks: blocks.map(([exerciseId, n]) => ({
					exerciseId,
					sets: Array.from({ length: n })
				}))
			}) as unknown as SessionPlan;
		expect(
			planDiffText(plan(['dumbbell-bench-press', 3]), plan(['dumbbell-floor-press', 3]))
		).toContain('remplace');
		expect(
			planDiffText(plan(['dumbbell-bench-press', 4]), plan(['dumbbell-bench-press', 2]))
		).toContain('2\u00a0séries de moins');
		expect(
			planDiffText(plan(['dumbbell-bench-press', 3]), plan(['dumbbell-bench-press', 3]))
		).toContain('ne change pas');
	});
});
