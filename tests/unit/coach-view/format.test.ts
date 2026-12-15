import { describe, expect, it } from 'vitest';
import type { Equipment } from '$lib/domain';
import { fieldValue, startValue } from '$lib/coach-view';

const bands: Equipment = {
	items: [
		{
			kind: 'bands',
			levels: [
				{ id: 'red', label: 'rouge' },
				{ id: 'blue', label: 'bleu' }
			]
		}
	]
} as unknown as Equipment;

describe('valeur unique (E08-03)', () => {
	it('élastique : libellé × reps', () => {
		expect(startValue({ kind: 'band', levelId: 'red' }, 12, null, bands)).toBe(
			'élastique\u00a0rouge\u00a0×\u00a012'.replace('élastique\u00a0', 'élastique ')
		);
	});
	it('deux haltères : 2 × 14 kg', () => {
		expect(startValue({ kind: 'implement', kg: 14, count: 2 }, 10, null, bands)).toBe(
			'2\u00a0×\u00a014\u00a0kg'
		);
	});
	it('un haltère : 14 kg', () => {
		expect(startValue({ kind: 'implement', kg: 14, count: 1 }, 10, null, bands)).toBe('14\u00a0kg');
	});
	it('poids du corps : × 6', () => {
		expect(startValue({ kind: 'none' }, 6, null, bands)).toBe('×\u00a06');
	});
	it('isométrique : 45 s', () => {
		expect(startValue({ kind: 'none' }, null, 45, bands)).toBe('45\u00a0s');
	});
});

describe('valeur d’une suggestion', () => {
	it('reps, tempo, charge avec unité', () => {
		expect(fieldValue('reps', 12, bands)).toBe('×\u00a012');
		expect(fieldValue('tempo', { eccentricS: 3, pauseS: 1 }, bands)).toBe(
			'descente 3\u00a0s · pause 1\u00a0s'
		);
		expect(fieldValue('load', { kind: 'barbell', totalKg: 60 }, bands)).toBe('60\u00a0kg');
		expect(fieldValue('load', null, bands)).toBeNull();
		expect(fieldValue('variant', 'pompes', bands, () => 'Pompes')).toBe('Pompes');
	});
});
