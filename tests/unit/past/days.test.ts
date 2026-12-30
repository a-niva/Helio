import { describe, expect, it } from 'vitest';
import { dayChoices, dayKey, parseDay, PAST_DAYS } from '../../../src/lib/past/days';

const NOW = new Date(2026, 11, 30, 9, 15).getTime();

describe('day choices', () => {
	it('offers today and the 13 days before, never the future', () => {
		const days = dayChoices(NOW);
		expect(days).toHaveLength(PAST_DAYS);
		expect(days[0]).toMatchObject({ key: '2026-12-30', label: 'Aujourd’hui' });
		expect(days[1]).toMatchObject({ key: '2026-12-29', label: 'Hier' });
		expect(days[13].key).toBe('2026-12-17');
		expect(days[2].label).toContain('28');
	});

	it('crosses months and years', () => {
		expect(dayChoices(new Date(2027, 0, 2, 8).getTime())[3].key).toBe('2026-12-30');
		expect(dayKey(new Date(2026, 0, 5).getTime())).toBe('2026-01-05');
	});

	it('accepts only a day of the window', () => {
		expect(parseDay('2026-12-20', NOW)).toBe('2026-12-20');
		expect(parseDay('2026-12-31', NOW)).toBeNull();
		expect(parseDay('2026-12-16', NOW)).toBeNull();
		expect(parseDay('hier', NOW)).toBeNull();
		expect(parseDay(null, NOW)).toBeNull();
	});
});
