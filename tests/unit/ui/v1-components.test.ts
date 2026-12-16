// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import RepColumn from '$lib/ui/RepColumn.svelte';

afterEach(cleanup);

describe('RepColumn', () => {
	it('fills count / max from the bottom with a scaleY, marks min and max', () => {
		render(RepColumn, { value: 8, min: 8, max: 12 });
		const col = screen.getByTestId('rep-column');
		expect(col.getAttribute('data-fill')).toBe('0.667');
		expect(col.getAttribute('data-over')).toBe('false');
		expect((col.querySelector('.rcol-fill') as HTMLElement).style.transform).toMatch(
			/^scaleY\(0\.6666/
		);
		const marks = [...col.querySelectorAll<HTMLElement>('.rcol-mark')].map((m) => m.style.bottom);
		expect(marks.map(parseFloat)).toEqual([expect.closeTo(66.667, 2), 100]);
		expect(col.querySelector('.rcol-labels')?.textContent).toBe('812');
		expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('8');
	});

	it('turns --ok above max, capped at full height; one mark for a single target', () => {
		render(RepColumn, { value: 14, min: 12, max: 12 });
		const col = screen.getByTestId('rep-column');
		expect(col.getAttribute('data-over')).toBe('true');
		expect(col.getAttribute('data-fill')).toBe('1');
		expect(col.querySelectorAll('.rcol-mark')).toHaveLength(1);
	});

	it('« prévu »: planned level, never over', () => {
		render(RepColumn, { value: 16, min: 10, max: 15, planned: true });
		const col = screen.getByTestId('rep-column');
		expect(col.classList.contains('rcol-planned')).toBe(true);
		expect(col.getAttribute('data-over')).toBe('false');
	});
});
