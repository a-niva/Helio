import { describe, expect, it } from 'vitest';
import { feasibleExercises } from '$lib/catalog';
import type { HelioEvent } from '$lib/domain';
import {
	buildTonPlan,
	defaultAnswers,
	draftToEquipment,
	onboardingEvents,
	sessionNames,
	toProfile
} from '$lib/settings';

const stamp = (evs: ReturnType<typeof onboardingEvents>): HelioEvent[] =>
	evs.map((e, i) => ({ ...e, id: `e${i}`, at: 1000 + i, v: 1 }) as HelioEvent);

describe('Ton plan (S25)', () => {
	it('alternates session names', () => {
		expect(sessionNames('Corps entier A', 3)).toEqual([
			'Corps entier A',
			'Corps entier B',
			'Corps entier A'
		]);
		expect(sessionNames('Haut du corps', 2)).toEqual(['Haut du corps', 'Haut du corps']);
	});

	it.each([
		['bodyweight', false],
		['dumbbells, bench and bar', true]
	])('only holds feasible exercises (%s)', (_n, withGear) => {
		const a = defaultAnswers();
		if (withGear) {
			a.equipment.dumbbells.on = true;
			a.equipment.bench.on = true;
			a.equipment.pullupBar = true;
		}
		const equipment = draftToEquipment(a.equipment);
		const view = buildTonPlan({
			now: 1_800_000_000_000,
			events: stamp(onboardingEvents(a)),
			equipment,
			profile: toProfile(a),
			days: a.days
		});
		const feasible = new Set(feasibleExercises(equipment).map((e) => e.id));
		expect(view.plan.blocks.length).toBeGreaterThan(0);
		for (const b of view.plan.blocks) expect(feasible.has(b.exerciseId), b.exerciseId).toBe(true);
		expect(view.week).toHaveLength(3);
		// Each day is its own session: two different full-body sessions alternate at 3 days a week.
		expect(view.week.map((w) => w.title)).toEqual([
			'Corps entier A',
			'Corps entier B',
			'Corps entier A'
		]);
		for (const w of view.week) expect(w.sub.length).toBeGreaterThan(0);
	});
});
