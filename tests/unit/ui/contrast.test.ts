import { describe, expect, it } from 'vitest';
import {
	CONTRAST_PAIRS,
	contrastRatio,
	resolveToken,
	themesFromCss,
	toHex
} from '$lib/ui/contrast';

// Vitest stubs CSS imports (even ?raw), and the project has no @types/node: read the file directly.
const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs as string)) as {
	readFileSync(path: string, encoding: string): string;
};
const css = readFileSync('src/lib/ui/tokens.css', 'utf8');
const themes = themesFromCss(css);

describe('token contrast (ported from check-contrast.mjs)', () => {
	for (const [name, vars] of Object.entries(themes)) {
		describe(`theme ${name}`, () => {
			for (const p of CONTRAST_PAIRS) {
				it(`--${p.fg} on --${p.bg} >= ${p.min}:1 (${p.role})`, () => {
					const fg = resolveToken(vars, vars[p.fg]);
					const bg = resolveToken(vars, vars[p.bg]);
					expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(p.min);
				});
			}
		});
	}

	it('covers 14 pairs in both themes (28 checks)', () => {
		expect(CONTRAST_PAIRS).toHaveLength(14);
	});

	it('the light theme redefines every surface and role that differs from dark', () => {
		for (const k of [
			'floor',
			'slab',
			'bone',
			'dust',
			'posed',
			'action',
			'coach',
			'caution',
			'ok'
		]) {
			expect(toHex(themes.light[k]).toLowerCase()).not.toBe(toHex(themes.dark[k]).toLowerCase());
		}
		expect(themes.light.coach.toLowerCase()).toBe('#17469e');
	});

	it('defines the documented scales', () => {
		const d = themes.dark;
		expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => d[`s-${n}`])).toEqual([
			'4px',
			'8px',
			'12px',
			'16px',
			'24px',
			'32px',
			'48px',
			'64px'
		]);
		expect([1, 2, 3, 4, 5].map((n) => d[`d-${n}`])).toEqual([
			'80ms',
			'120ms',
			'200ms',
			'320ms',
			'600ms'
		]);
		expect(d['t-giant']).toContain('240px');
		expect(d['t-label']).toContain('13px');
	});
});
