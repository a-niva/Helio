import { describe, expect, it } from 'vitest';
import type { HelioEvent } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';
import {
	dayEditEvent,
	editView,
	entriesOf,
	localDate,
	proposalDate,
	toEditorSets
} from '$lib/exercise-editor';
import { defaultAnswers, draftToEquipment, onboardingEvents, toProfile } from '$lib/settings';
import { buildToday, type TodayInput } from '$lib/today/today';

// Monday 14 Dec 2026, a preferred day of the default answers.
const MONDAY = new Date(2026, 11, 14, 18, 0).getTime();

function setup(at = MONDAY) {
	const a = defaultAnswers();
	a.equipment.dumbbells.on = true;
	const events = onboardingEvents(a).map(
		(e, i) => ({ ...e, id: `e${i}`, at: MONDAY - 100_000 + i, v: 1 }) as HelioEvent
	);
	const input: TodayInput = {
		now: at,
		events,
		equipment: draftToEquipment(a.equipment),
		settings: DEFAULT_SETTINGS,
		profile: { ...toProfile(a), sessionMinutes: 45 },
		readiness: null
	};
	return input;
}
const ctx = (i: TodayInput, date: string | null = localDate(i.now)) => ({
	events: i.events,
	equipment: i.equipment,
	now: i.now,
	date
});

describe('edits on today’s view', () => {
	it('returns the view untouched when nothing was edited', () => {
		const i = setup();
		const view = buildToday(i);
		const out = editView(view, {}, ctx(i));
		expect(out.plan).toBe(view.plan);
		expect(out.rows).toBe(view.rows);
		expect(out.entries.map((e) => e.block.blockId)).toEqual(view.plan.blocks.map((b) => b.blockId));
	});

	it('puts the edits in the plan that will start', () => {
		const i = setup();
		const view = buildToday(i);
		const [first, second] = entriesOf(view.plan);
		const out = editView(
			view,
			{
				removed: [second.key],
				sets: {
					[first.key]: {
						exerciseId: first.block.exerciseId,
						sets: toEditorSets(first.block).slice(0, 1)
					}
				}
			},
			ctx(i)
		);
		expect(out.plan.blocks[0].sets).toHaveLength(1);
		expect(out.plan.blocks).toHaveLength(view.plan.blocks.length - 1);
		expect(out.rows).toHaveLength(view.rows.length);
		expect(out.rows.filter((r) => r.removed).map((r) => r.exerciseId)).toEqual([
			second.block.exerciseId
		]);
		expect(out.plan.estimatedMin).toBeLessThan(view.plan.estimatedMin);
		expect(out.removed.map((r) => r.entry.key)).toEqual([second.key]);
	});

	it('applies the list saved on the Plan tab for that day only', () => {
		const i = setup();
		const view = buildToday(i);
		const kept = entriesOf(view.plan).slice(1);
		const saved = {
			...dayEditEvent(localDate(MONDAY), view.plan.name, kept),
			id: 'd',
			at: MONDAY - 1000,
			v: 1
		} as HelioEvent;
		const events = [...i.events, saved];
		const out = editView(view, {}, { ...ctx(i), events });
		expect(out.plan.blocks.map((b) => b.exerciseId)).toEqual(kept.map((e) => e.block.exerciseId));
		expect(out.removed).toEqual([]);
		expect(editView(view, {}, { ...ctx(i, null), events }).plan).toBe(view.plan);
		expect(editView(view, {}, { ...ctx(i, '2026-12-16'), events }).plan).toBe(view.plan);
	});

	it('dates the proposal: today, or the next planned day when nothing is left today', () => {
		const tuesday = setup(MONDAY + 86_400_000);
		expect(proposalDate(buildToday(setup()).state, setup().events, MONDAY)).toBe('2026-12-14');
		expect(proposalDate(buildToday(tuesday).state, tuesday.events, tuesday.now)).toBe('2026-12-16');
	});
});
