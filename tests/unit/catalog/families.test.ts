import { describe, expect, it } from 'vitest';
import {
	EXERCISES,
	exerciseById,
	FAMILIES,
	familyOf,
	familyPrefs,
	preferencePrior
} from '$lib/catalog';
import type { HelioEvent } from '$lib/domain';
import { FAMILY_PREFS_KEY } from '$lib/domain/ext-prefs';
import { affinities } from '$lib/coach/estimators/habits';
import { buildJournal } from '$lib/coach/journal';

const setting = (value: unknown, id: string) =>
	({
		id,
		at: 0,
		type: 'SettingChanged',
		payload: { key: FAMILY_PREFS_KEY, value }
	}) as unknown as HelioEvent;

describe('movement families', () => {
	it('every exercise belongs to exactly one family', () => {
		for (const ex of EXERCISES) expect(familyOf(ex), ex.id).toBeDefined();
		const patterns = FAMILIES.flatMap((f) => f.patterns);
		expect(new Set(patterns).size).toBe(patterns.length);
	});

	it('reads the last stored preferences', () => {
		expect(familyPrefs([])).toEqual({});
		expect(familyPrefs([setting({ squat: 1 }, 'a'), setting({ squat: -1 }, 'b')])).toEqual({
			squat: -1
		});
	});

	it('turns preferences into a starting affinity the journal then adjusts', () => {
		const squat = exerciseById('goblet-squat')!;
		expect(preferencePrior({ squat: 1 }, squat)).toBe(0.6);
		expect(preferencePrior({ squat: -1 }, squat)).toBe(-1);
		expect(preferencePrior({ hinge: -1 }, squat)).toBe(0);
		const aff = affinities(buildJournal([]), new Map([[squat.id, -1]]));
		expect(aff.get(squat.id)).toBe(-1);
	});
});
