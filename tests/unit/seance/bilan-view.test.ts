import { describe, expect, it } from 'vitest';
import { bilanView, countAt } from '../../../src/routes/seance/bilan/view';

const rec = (id: string) => ({
	exerciseId: id,
	name: id,
	text: '20 kg × 10',
	before: 'avant : 18 kg'
});

describe('bilanView', () => {
	it('picks the record variant with the record count', () => {
		const v = bilanView([rec('a'), rec('b')], 9);
		expect(v).toMatchObject({ variant: 'record', title: 'Bien joué', big: 2 });
		expect(v.records).toHaveLength(2);
	});
	it('picks the sober variant with the set count when there is no record', () => {
		expect(bilanView([], 9)).toEqual({
			variant: 'complete',
			title: 'Séance complète',
			big: 9,
			records: []
		});
	});
});

describe('countAt', () => {
	it('ramps from 0 to N and holds', () => {
		expect(countAt(4, 0, 600)).toBe(0);
		expect(countAt(4, 300, 600)).toBe(2);
		expect(countAt(4, 600, 600)).toBe(4);
		expect(countAt(4, 900, 600)).toBe(4);
	});
});
