import { describe, expect, it } from 'vitest';

/** 3b-10: colors live in tokens.css only; components and pages use var(--…). */
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
const ALLOWED = ['/tokens.css', '/theme.ts', '/contrast.ts'];

const sources = import.meta.glob<string>('/src/**/*.{svelte,css,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
});
const files = Object.entries(sources).filter(([path]) => !ALLOWED.some((a) => path.endsWith(a)));

describe('no hard-coded colors', () => {
	it('scans the sources', () => {
		expect(files.length).toBeGreaterThan(50);
	});

	for (const [path, text] of files) {
		it(`${path} uses tokens only`, () => {
			const bad = text.split('\n').filter((l) => COLOR.test(l));
			expect(bad).toEqual([]);
		});
	}
});
