import { describe, expect, it } from 'vitest';
import { fadeMask, fadeSides } from '$lib/ui/scrollFade';

describe('fadeSides', () => {
	it('shows nothing when the content fits', () => {
		expect(fadeSides(0, 300, 300)).toEqual({ start: false, end: false });
		expect(fadeSides(0, 300, 300.5)).toEqual({ start: false, end: false });
	});
	it('fades the end at the top of a long list', () => {
		expect(fadeSides(0, 300, 600)).toEqual({ start: false, end: true });
	});
	it('fades both sides in the middle', () => {
		expect(fadeSides(100, 300, 600)).toEqual({ start: true, end: true });
	});
	it('fades only the start at the bottom (sub-pixel tolerant)', () => {
		expect(fadeSides(300, 300, 600)).toEqual({ start: true, end: false });
		expect(fadeSides(299.5, 300, 600)).toEqual({ start: true, end: false });
	});
});

describe('fadeMask', () => {
	it('is empty without hidden content', () => {
		expect(fadeMask('y', { start: false, end: false }, 24)).toBe('');
	});
	it('fades the bottom edge on y and the right edge on x', () => {
		expect(fadeMask('y', { start: false, end: true }, 24)).toContain('to bottom');
		expect(fadeMask('y', { start: false, end: true }, 24)).toContain('calc(100% - 24px)');
		expect(fadeMask('x', { start: false, end: true }, 16)).toContain('to right');
	});
});
