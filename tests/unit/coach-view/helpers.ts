import type { CoachContext, HelioEvent } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { EXERCISES } from '$lib/catalog';
import { defaultAnswers, draftToEquipment, onboardingEvents } from '$lib/settings';

export const NOW = new Date(2026, 11, 14, 18, 0).getTime();

export function stamp(e: object, i: number, at: number): HelioEvent {
	return { ...e, id: `x${i}`, at, v: 1 } as HelioEvent;
}

/** Dumbbells, bench and pull-up bar, no history. */
export function baseContext(extra: object[] = []): CoachContext {
	const a = defaultAnswers();
	a.equipment.dumbbells.on = true;
	a.equipment.bench.on = true;
	a.equipment.pullupBar = true;
	const onboarding = onboardingEvents(a).map((e, i) => stamp(e, i, NOW - 100_000 + i));
	const more = extra.map((e, i) => stamp(e, 1000 + i, NOW - 1000 + i));
	return {
		now: NOW,
		events: [...onboarding, ...more],
		catalog: EXERCISES,
		equipment: draftToEquipment(a.equipment),
		settings: DEFAULT_SETTINGS
	};
}
