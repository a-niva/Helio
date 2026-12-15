import { describe, expect, it } from 'vitest';
import { buildLexicon, normalize, numberForms, parse, vocabulary } from '$lib/voice';

const lex = buildLexicon();
const num = (n: number, weak = false) => ({ kind: 'number', n, weak });

describe('numbers 0-100', () => {
	it('every written form of all 101 numbers parses to that number', () => {
		for (let n = 0; n <= 100; n++) {
			const forms = numberForms(n);
			expect(forms.length, `forms of ${n}`).toBeGreaterThan(0);
			for (const form of forms) {
				expect(parse(form, 0, lex), `"${form}"`).toEqual([num(n)]);
				expect(
					parse(form.replace(/ /g, '-').toUpperCase(), 0, lex),
					`hyphenated "${form}"`
				).toEqual([num(n)]);
			}
			expect(parse(String(n), 0, lex)).toEqual([num(n)]);
		}
	});

	it('knows the tricky forms', () => {
		const expected: Record<string, number> = {
			'vingt et un': 21,
			'vingt un': 21,
			'soixante et onze': 71,
			'quatre vingt': 80,
			'quatre vingts': 80,
			'quatre vingt dix neuf': 99,
			cent: 100,
			septante: 70,
			huitante: 80,
			octante: 80,
			nonante: 90,
			'nonante neuf': 99,
			'septante et un': 71,
			'huitante et un': 81
		};
		for (const [w, n] of Object.entries(expected)) expect(parse(w, 0, lex)).toEqual([num(n)]);
	});

	it('does not accept numbers above 100', () => {
		expect(parse('150', 0, lex)).toEqual([]);
		expect(parse('2024', 0, lex)).toEqual([]);
	});
});

describe('keywords and weak words', () => {
	it('maps keyword variants', () => {
		const kw = (w: string) => parse(w, 0, lex);
		for (const w of ['stop', 'stoppe', 'stopper', 'top', 'fini'])
			expect(kw(w)).toEqual([{ kind: 'keyword', kw: 'stop' }]);
		for (const w of ['go', 'gaux', 'goh']) expect(kw(w)).toEqual([{ kind: 'keyword', kw: 'go' }]);
		expect(kw('non')).toEqual([{ kind: 'keyword', kw: 'no' }]);
		for (const w of ['annule', 'annulé', 'annuler', 'efface'])
			expect(kw(w)).toEqual([{ kind: 'keyword', kw: 'undo' }]);
	});

	it('flags homophones as weak', () => {
		const weak: Record<string, number> = {
			hein: 1,
			de: 2,
			deu: 2,
			troie: 3,
			cat: 4,
			saint: 5,
			sain: 5,
			sein: 5,
			si: 6,
			scie: 6,
			cis: 6,
			cette: 7,
			set: 7,
			oui: 8,
			wi: 8,
			dis: 10,
			dit: 10,
			douce: 12,
			vin: 20,
			vain: 20,
			sans: 100,
			sang: 100
		};
		for (const [w, n] of Object.entries(weak)) expect(parse(w, 0, lex), w).toEqual([num(n, true)]);
	});

	it('personal mappings are weak, normalized, and never override strong words', () => {
		const l = buildLexicon([
			{ word: 'Sète', n: 7 },
			{ word: 'deux', n: 5 },
			{ word: 'stop', n: 9 }
		]);
		expect(parse('sete', 0, l)).toEqual([num(7, true)]);
		expect(parse('deux', 0, l)).toEqual([num(2)]);
		expect(parse('stop', 0, l)).toEqual([{ kind: 'keyword', kw: 'stop' }]);
	});
});

describe('parse', () => {
	it('drops unknown words and normalizes input', () => {
		expect(parse("Euh… QUATRE-VINGT-DIX, c'est bon", 0, lex)).toEqual([num(90)]);
	});

	it('reads the longest form first', () => {
		expect(parse('dix sept', 0, lex)).toEqual([num(17)]);
		expect(parse('soixante dix sept', 0, lex)).toEqual([num(77)]);
	});

	it('splits glued digits into a consecutive run', () => {
		expect(parse('123', 0, lex)).toEqual([num(1), num(2), num(3)]);
		expect(parse('1011', 9, lex)).toEqual([num(10), num(11)]);
		expect(parse('1 2 345', 0, lex)).toEqual([1, 2, 3, 4, 5].map((n) => num(n)));
		expect(parse('45', 3, lex)).toEqual([num(4), num(5)]);
	});

	it('keeps a small raw number that is the next count or a total', () => {
		expect(parse('12', 0, lex)).toEqual([num(12)]);
		expect(parse('12', 11, lex)).toEqual([num(12)]);
		expect(parse('13', 11, lex)).toEqual([num(13)]);
	});

	it('falls back to the raw number when digits are not consecutive', () => {
		expect(parse('57', 3, lex)).toEqual([num(57)]);
		expect(parse('1012', 9, lex)).toEqual([]);
	});

	it('disambiguates "quatre vingt" + "quatre vingt un"', () => {
		expect(parse('quatre vingt quatre vingt un', 79, lex)).toEqual([num(80), num(81)]);
		expect(parse('quatre vingt quatre', 0, lex)).toEqual([num(84)]);
	});

	it('handles empty input', () => {
		expect(parse('', 0, lex)).toEqual([]);
		expect(parse('   ', 5, lex)).toEqual([]);
	});

	it('averages under 1 ms per phrase', () => {
		const phrases = [
			'un deux trois quatre cinq six sept huit neuf dix onze douze',
			'quatre vingt dix neuf stop',
			"oui c'est ça de la musique cent",
			'1 2 3 4 5 6 7 8 9 10 11 12',
			'123456789',
			'soixante et onze non quatre vingt un annule',
			'euh vingt et un vingt deux vingt trois cette'
		];
		for (let i = 0; i < 200; i++) parse(phrases[i % phrases.length], i % 20, lex); // warm-up
		const runs = 5000;
		const t0 = performance.now();
		for (let i = 0; i < runs; i++) parse(phrases[i % phrases.length], i % 20, lex);
		const avg = (performance.now() - t0) / runs;
		expect(avg).toBeLessThan(1);
	});
});

describe('vocabulary', () => {
	it('lists every form once, with [unk]', () => {
		const v = vocabulary([{ word: 'sète', n: 7 }]);
		expect(new Set(v).size).toBe(v.length);
		expect(v).toContain('[unk]');
		for (let n = 0; n <= 100; n++) for (const f of numberForms(n)) expect(v).toContain(f);
		for (const w of [
			'stop',
			'stoppe',
			'stopper',
			'top',
			'fini',
			'go',
			'gaux',
			'goh',
			'non',
			'annule',
			'annuler',
			'efface'
		])
			expect(v).toContain(w);
		for (const w of ['hein', 'de', 'cette', 'oui', 'dis', 'sans', 'sete']) expect(v).toContain(w);
		expect(vocabulary()).not.toContain('sete');
	});
});

describe('normalize', () => {
	it('strips accents, case and punctuation', () => {
		expect(normalize('  Été-Œuf, l’ami! ')).toBe('ete oeuf l ami');
	});
});
