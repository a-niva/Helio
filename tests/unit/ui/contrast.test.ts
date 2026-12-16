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

	it('covers 18 pairs in both themes (36 checks)', () => {
		expect(CONTRAST_PAIRS).toHaveLength(18);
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
			'ok',
			'ghost',
			'line',
			'slab-2'
		]) {
			expect(toHex(themes.light[k]).toLowerCase()).not.toBe(toHex(themes.dark[k]).toLowerCase());
		}
		expect(themes.light.coach.toLowerCase()).toBe('#1f5fd0');
	});

	describe('v4 palette (refonte/01-vision.md §3)', () => {
		const V4 = {
			dark: {
				floor: '#000000',
				slab: '#0e0e0c',
				'slab-2': '#1b1a17',
				line: '#2c2a26',
				bone: '#f5f1e8',
				dust: '#9d988e',
				ghost: '#16140f',
				action: '#ffc21a',
				coach: '#7fb2ff',
				pr: '#ff4b2b',
				ok: '#5bc27a'
			},
			light: {
				floor: '#f4f2ec',
				slab: '#ffffff',
				'slab-2': '#e6e2d8',
				line: '#cfcabe',
				bone: '#11110f',
				dust: '#5b574f',
				ghost: '#ebe8df',
				action: '#e0a400',
				coach: '#1f5fd0',
				pr: '#d42a10',
				ok: '#23864a'
			}
		} as const;
		const c = (vars: Record<string, string>, fg: string, bg: string) =>
			contrastRatio(resolveToken(vars, vars[fg]), resolveToken(vars, vars[bg]));

		for (const name of ['dark', 'light'] as const) {
			const vars = themes[name];
			it(`${name}: every v4 token has the value of the vision`, () => {
				for (const [k, v] of Object.entries(V4[name])) expect(vars[k].toLowerCase()).toBe(v);
			});
			it(`${name}: --dust >= 4.5 and --bone >= 7 on --floor`, () => {
				expect(c(vars, 'dust', 'floor')).toBeGreaterThanOrEqual(4.5);
				expect(c(vars, 'bone', 'floor')).toBeGreaterThanOrEqual(7);
			});
			it(`${name}: --on-action >= 7 on --action`, () => {
				expect(c(vars, 'on-action', 'action')).toBeGreaterThanOrEqual(7);
			});
			it(`${name}: the ghost segments show without competing with the digits`, () => {
				const r = c(vars, 'ghost', 'floor');
				expect(r).toBeGreaterThan(1.08);
				expect(r).toBeLessThan(1.5);
			});
		}

		it('dark is pure black and the posed floor matches it', () => {
			expect(themes.dark.floor).toBe('#000000');
			expect(themes.dark.posed).toBe('#000000');
		});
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
