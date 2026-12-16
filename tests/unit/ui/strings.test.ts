import { describe, expect, it } from 'vitest';
import { allTexts, fmt, LEXICON_RULES, STR } from '$lib/ui/strings.fr';

describe('lexicon', () => {
	const texts = allTexts();

	it('has the 30 referenced entries', () => {
		expect(Object.keys(STR)).toHaveLength(30);
		expect(texts.length).toBeGreaterThan(30);
	});

	it('contains no forbidden word', () => {
		for (const { id, text } of texts) {
			for (const w of LEXICON_RULES.forbidden) {
				expect(text.toLowerCase().includes(w.toLowerCase()), `${id} contains "${w}"`).toBe(false);
			}
		}
	});

	it('stays short: at most 20 words per text', () => {
		for (const { id, text } of texts) {
			const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w));
			expect(words.length, id).toBeLessThanOrEqual(LEXICON_RULES.maxWordsElsewhere);
		}
	});

	it('uses non-breaking spaces before ? : ; » and after «, never a plain one', () => {
		for (const { id, text } of texts) {
			expect(/ [?:;!»]/.test(text), `${id}: plain space before punctuation`).toBe(false);
			expect(/« /.test(text), `${id}: plain space after «`).toBe(false);
		}
	});

	it('keeps session texts to 8 words', () => {
		const ids = ['L-02', 'L-04', 'L-09', 'L-12'] as const;
		for (const id of ids) {
			const words = STR[id].split(/\s+/).filter((w) => /[\p{L}\p{N}{]/u.test(w));
			expect(words.length, id).toBeLessThanOrEqual(LEXICON_RULES.maxWordsInSession);
		}
	});

	it('keeps buttons short (1 to 3 words)', () => {
		const buttons = [
			STR['L-03'].accept,
			STR['L-03'].later,
			STR['L-08'].action,
			STR['L-16'].resume,
			STR['L-16'].finish,
			STR['L-16'].abandon,
			STR['L-18'].resume,
			STR['L-22'].easy,
			STR['L-26'].action
		];
		for (const b of buttons) expect(b.split(/\s+/).length).toBeLessThanOrEqual(4);
	});
});

describe('fmt', () => {
	it('fills placeholders', () => {
		expect(fmt(STR['L-08'].text, { set: 3, reps: 12 })).toBe('Série 3 · 12\u00a0reps');
		expect(fmt(STR['L-19'].text, { load: 24 })).toBe(
			'24\u00a0kg, c’est ton max. Nouveau matériel\u00a0?'
		);
	});

	it('leaves unknown placeholders and plain strings untouched', () => {
		expect(fmt(STR['L-06'], undefined)).toBe(STR['L-06']);
	});
});
