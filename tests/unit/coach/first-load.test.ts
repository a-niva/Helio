import { describe, expect, it } from 'vitest';
import { EXERCISES, exerciseById } from '$lib/catalog';
import { loadKg } from '$lib/session/spoken';
import { targetFor } from '$lib/coach/decisions/progression';
import { createEnv } from '$lib/coach/env';
import { DEFAULT_SETTINGS, type Equipment, type HelioEvent } from '$lib/domain';

const T0 = Date.UTC(2026, 0, 5, 18);
const plates = (max: number) =>
	[20, 15, 10, 5, 2.5, 1.25].filter((kg) => kg <= max).map((kg) => ({ kg, count: 4 }));
const gear = (max: number): Equipment => ({
	items: [
		{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 60, stepKg: 0, count: 2, plates: plates(max) }
	]
});
const kgOf = (max: number, events: HelioEvent[] = []) => {
	const env = createEnv({
		now: T0,
		events,
		catalog: EXERCISES,
		equipment: gear(max),
		settings: DEFAULT_SETTINGS
	});
	return loadKg(targetFor(env, exerciseById('concentration-curl')!, null).load)!;
};

describe('first load of an exercise never done', () => {
	it('does not grow with the plates owned', () => {
		expect(kgOf(20)).toBeLessThanOrEqual(12);
		expect(kgOf(20)).toBeLessThanOrEqual(kgOf(2.5) + 2.5);
	});
});
