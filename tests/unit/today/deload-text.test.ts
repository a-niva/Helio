import { describe, expect, it } from 'vitest';
import { deloadCause, deloadText } from '$lib/today';

describe('deload banner', () => {
	it('names the cause: fatigue signal wins over the cycle', () => {
		expect(deloadCause({ signal: 'drop', weeksSince: 6, threshold: 5 })).toBe('fatigue');
		expect(deloadCause({ signal: 'overload', weeksSince: 2, threshold: 5 })).toBe('fatigue');
	});
	it('end of cycle when the threshold is reached without signal', () => {
		expect(deloadCause({ signal: null, weeksSince: 5, threshold: 5 })).toBe('cycle');
	});
	it('unknown otherwise', () => {
		expect(deloadCause({ signal: null, weeksSince: 2, threshold: 5 })).toBe('unknown');
	});
	it('uses the exact French copy', () => {
		expect(deloadText({ weekStart: 0, cause: 'cycle', weeks: 5 })).toBe(
			'Après 5 semaines, on allège : moins de séries, effort plus doux.'
		);
		expect(deloadText({ weekStart: 0, cause: 'fatigue', weeks: 2 })).toBe(
			'Fatigue en hausse : on allège cette semaine, moins de séries, effort plus doux.'
		);
		expect(deloadText({ weekStart: 0, cause: 'unknown', weeks: 0 })).toBe(
			'Semaine plus légère proposée : moins de séries, effort plus doux.'
		);
	});
});
