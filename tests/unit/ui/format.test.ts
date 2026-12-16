import { describe, expect, it } from 'vitest';
import {
	fmtDateLong,
	fmtDateShort,
	fmtDateTime,
	fmtKg,
	fmtMonth,
	fmtPercent,
	fmtRange,
	fmtSets
} from '$lib/ui/format';

const N = ' ';

describe('numbers', () => {
	it('formats kilograms with a French decimal comma', () => {
		expect(fmtKg(16)).toBe(`16${N}kg`);
		expect(fmtKg(22.5)).toBe(`22,5${N}kg`);
		expect(fmtKg(-2)).toBe(`−2${N}kg`);
	});
	it('formats sets as count × load', () => {
		expect(fmtSets(2, 16)).toBe(`2${N}×${N}16${N}kg`);
		expect(fmtSets(3, 7.5)).toBe(`3${N}×${N}7,5${N}kg`);
	});
	it('formats percentages with the true minus sign', () => {
		expect(fmtPercent(40)).toBe(`40${N}%`);
		expect(fmtPercent(-40)).toBe(`−40${N}%`);
		expect(fmtPercent(11.46)).toBe(`11,46${N}%`);
	});
	it('formats ranges with an en dash', () => {
		expect(fmtRange(8, 12)).toBe('8–12');
		expect(fmtRange(8, 8)).toBe('8');
	});
});

describe('dates', () => {
	const d = new Date(2026, 11, 16, 14, 5).getTime();
	it('formats short, long, month and date-time', () => {
		expect(fmtDateShort(d)).toBe('mer. 16 déc.');
		expect(fmtDateLong(d)).toBe('mercredi 16 décembre');
		expect(fmtMonth(d)).toBe('décembre 2026');
		expect(fmtDateTime(d)).toBe('mer. 16 déc. · 14:05');
	});
});
