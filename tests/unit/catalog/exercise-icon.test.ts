import { describe, expect, it } from 'vitest';
import { exerciseIcon } from '../../../src/lib/catalog/exercise-icon';

describe('exerciseIcon', () => {
	it('maps each load kind to its implement', () => {
		expect(exerciseIcon({ loadKind: 'dumbbell_pair', requires: ['dumbbell_adjustable'] })).toBe(
			'dumbbell'
		);
		expect(exerciseIcon({ loadKind: 'dumbbell_single', requires: ['dumbbell_fixed'] })).toBe(
			'dumbbell'
		);
		expect(exerciseIcon({ loadKind: 'kettlebell', requires: ['kettlebell'] })).toBe('kettlebell');
		expect(exerciseIcon({ loadKind: 'barbell', requires: ['barbell'] })).toBe('barbell');
		expect(exerciseIcon({ loadKind: 'band', requires: ['bands'] })).toBe('band');
	});
	it('prefers the pull-up bar, then vest, bench, bodyweight', () => {
		expect(exerciseIcon({ loadKind: 'bodyweight_plus', requires: ['pullup_bar'] })).toBe('pullup');
		expect(exerciseIcon({ loadKind: 'bodyweight_plus', requires: ['added_weight'] })).toBe('vest');
		expect(exerciseIcon({ loadKind: 'bodyweight', requires: ['bench'] })).toBe('bench');
		expect(exerciseIcon({ loadKind: 'bodyweight', requires: [] })).toBe('bodyweight');
	});
});
