import { describe, expect, it } from 'vitest';
import { allEngagementTexts } from '$lib/engagement';
import { allTexts, LEXICON_RULES } from '$lib/ui/strings.fr';

const sources = import.meta.glob<string>(
	[
		'/src/lib/engagement/*.ts',
		'/src/routes/reprise/*.svelte',
		'/src/routes/(tabs)/aujourdhui/+page.svelte',
		'/src/routes/(tabs)/progres/+page.svelte'
	],
	{ query: '?raw', import: 'default', eager: true }
);
const forbidden = LEXICON_RULES.forbidden.filter((w) => w !== '!');

/** French text of a source file: string literals and markup text, comments and imports removed. */
function visibleText(src: string): string[] {
	const code = src
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/^\s*\/\/.*$/gm, '');
	const out: string[] = [];
	for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1).)*?)\1/g)) out.push(m[2]);
	for (const m of code.matchAll(/>([^<>{}]+)</g)) out.push(m[1]);
	return out.filter((t) => /\p{L}{3,}/u.test(t));
}

const wordRe = (w: string) =>
	new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu');

describe('lexicon L14-03 (scenario 14-1)', () => {
	it('strings.fr.ts and the engagement texts contain no forbidden word', () => {
		for (const { id, text } of [...allTexts(), ...allEngagementTexts()])
			for (const w of LEXICON_RULES.forbidden)
				expect(text.toLowerCase().includes(w.toLowerCase()), `${id}: "${w}"`).toBe(false);
	});

	it('the text of the S21, S02 recap and rhythm sources has no forbidden word', () => {
		expect(Object.keys(sources).length).toBeGreaterThan(5);
		for (const [f, source] of Object.entries(sources))
			for (const t of visibleText(source))
				for (const w of forbidden)
					expect(wordRe(w).test(t), `${f}: "${t.slice(0, 50)}" contains "${w}"`).toBe(false);
	});

	it('has no exclamation mark and no plain space before : ? ;', () => {
		for (const { id, text } of allEngagementTexts()) {
			expect(text.includes('!'), id).toBe(false);
			expect(/ [?:;]/.test(text), id).toBe(false);
		}
	});
});
