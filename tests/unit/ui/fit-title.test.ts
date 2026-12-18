import { describe, expect, it } from 'vitest';
import { fitSizes, pickFitSize } from '$lib/ui/fit-title';

/** Greedy word wrap with a uniform glyph width (condensed caps: ~0.52 em, conservative incl. spacing). */
function wrapLines(text: string, width: number, size: number, glyph = 0.52): number {
	const cap = Math.floor(width / (size * glyph));
	let lines = 1;
	let cur = 0;
	for (const w of text.toUpperCase().split(' ')) {
		const need = cur === 0 ? w.length : cur + 1 + w.length;
		if (need <= cap) cur = need;
		else {
			lines += 1;
			cur = w.length;
		}
	}
	return lines;
}

describe('fitSizes', () => {
	it('steps by 4 px from max to min', () => {
		expect(fitSizes(40, 32)).toEqual([40, 36, 32]);
		expect(fitSizes(40, 34)).toEqual([40, 36, 34]);
		expect(fitSizes(32, 32)).toEqual([32]);
	});
});

describe('pickFitSize', () => {
	const W = 360 - 2 * 16;
	it('keeps max for a short name', () => {
		expect(pickFitSize(40, 32, 2, (s) => wrapLines('Squat', W, s))).toEqual({
			size: 40,
			fits: true
		});
	});
	it('fits "Soulevé de terre roumain haltères" on 2 lines at 36 px or less', () => {
		const t = 'Soulevé de terre roumain haltères';
		const r = pickFitSize(40, 32, 2, (s) => wrapLines(t, W, s));
		expect(r.fits).toBe(true);
		expect(r.size).toBeLessThanOrEqual(36);
		expect(wrapLines(t, W, r.size)).toBeLessThanOrEqual(2);
	});
	it('falls back to min with fits=false when nothing fits', () => {
		expect(pickFitSize(40, 32, 2, () => 3)).toEqual({ size: 32, fits: false });
	});
});
