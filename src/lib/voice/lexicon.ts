import type { Keyword, LexItem, PersonalMapping } from '$lib/domain/voice';

/** Longest phrase (in words) the parser tries to match. */
export const MAX_PHRASE_WORDS = 5;

/** Lowercase, strip accents, turn every non-alphanumeric run into one space. */
export function normalize(text: string): string {
	return text
		.toLowerCase()
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

const UNITS = [
	'zero',
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'sept',
	'huit',
	'neuf',
	'dix',
	'onze',
	'douze',
	'treize',
	'quatorze',
	'quinze',
	'seize'
];

/** `tens` + unit 1..9 in every tolerated written form ("et un", "un", "deux"…). */
function withUnits(tens: string, unit: number): string[] {
	if (unit === 1) return [`${tens} et un`, `${tens} un`];
	return [`${tens} ${UNITS[unit]}`];
}

/** Every accepted normalized written form of `n` (0..100). */
export function numberForms(n: number): string[] {
	if (!Number.isInteger(n) || n < 0 || n > 100) return [];
	if (n <= 16) return [UNITS[n]];
	if (n <= 19) return [`dix ${UNITS[n - 10]}`];
	if (n === 100) return ['cent'];
	const tensNames: Record<number, string> = {
		20: 'vingt',
		30: 'trente',
		40: 'quarante',
		50: 'cinquante',
		60: 'soixante'
	};
	if (n < 70) {
		const t = Math.floor(n / 10) * 10;
		const u = n % 10;
		return u === 0 ? [tensNames[t]] : withUnits(tensNames[t], u);
	}
	if (n < 80) {
		const u = n - 70;
		const out: string[] = [];
		if (u === 0) out.push('soixante dix', 'septante');
		else {
			if (u === 1) out.push('soixante et onze', 'soixante onze');
			else if (u <= 6) out.push(`soixante ${UNITS[10 + u]}`);
			else out.push(`soixante dix ${UNITS[u]}`);
			out.push(...withUnits('septante', u));
		}
		return out;
	}
	if (n < 90) {
		const u = n - 80;
		if (u === 0) return ['quatre vingt', 'quatre vingts', 'huitante', 'octante'];
		return [
			...withUnits('quatre vingt', u),
			...withUnits('huitante', u),
			...withUnits('octante', u)
		];
	}
	const u = n - 90;
	if (u === 0) return ['quatre vingt dix', 'nonante'];
	const out: string[] = [];
	if (u <= 6) out.push(`quatre vingt ${UNITS[10 + u]}`);
	else out.push(`quatre vingt dix ${UNITS[u]}`);
	out.push(...withUnits('nonante', u));
	return out;
}

const KEYWORDS: Record<Keyword, string[]> = {
	stop: ['stop', 'stoppe', 'stopper', 'top', 'fini'],
	go: ['go', 'gaux', 'goh', 'gow', 'gau', 'gô'],
	no: ['non'],
	undo: ['annule', 'annuler', 'efface']
};

/**
 * A command said over an announcement of the app (stop, go, annule; never « non », which needs a
 * number). Null when the announcement itself carries that sound (« gobelet » holds « go »): then
 * what is heard may be the app's own voice.
 */
export function commandOver(heard: string, announcement: string): string | null {
	const echo = normalize(announcement).split(' ');
	const words = normalize(heard).split(' ');
	for (let i = words.length - 1; i >= 0; i--) {
		const kw = (Object.keys(KEYWORDS) as Keyword[]).find(
			(k) => k !== 'no' && KEYWORDS[k].includes(words[i])
		);
		if (!kw) continue;
		if (echo.some((e) => KEYWORDS[kw].some((f) => e.includes(f)))) return null;
		return words[i];
	}
	return null;
}

/** Homophones: accepted only when they equal the expected next number. */
const WEAK_WORDS: Record<number, string[]> = {
	1: ['hein'],
	2: ['de', 'deu'],
	3: ['troie'],
	4: ['cat'],
	5: ['saint', 'sain', 'sein'],
	6: ['si', 'scie', 'cis'],
	7: ['cette', 'set', 'cet'],
	8: ['oui', 'wi'],
	9: ['neuve', 'oeuf'],
	10: ['dis', 'dit'],
	12: ['douce'],
	20: ['vin', 'vain', 'vint'],
	100: ['sans', 'sang']
};

export interface Lexicon {
	/** normalized phrase → number 0..100 (strong) */
	numbers: ReadonlyMap<string, number>;
	keywords: ReadonlyMap<string, Keyword>;
	/** normalized phrase → number (weak: homophones and personal mapping) */
	weak: ReadonlyMap<string, number>;
	/** longest phrase length (in words), capped at MAX_PHRASE_WORDS */
	maxWords: number;
}

const wordCount = (s: string) => s.split(' ').length;

export function buildLexicon(personal: readonly PersonalMapping[] = []): Lexicon {
	const numbers = new Map<string, number>();
	for (let n = 0; n <= 100; n++) for (const f of numberForms(n)) numbers.set(f, n);

	const keywords = new Map<string, Keyword>();
	for (const [kw, forms] of Object.entries(KEYWORDS) as [Keyword, string[]][])
		for (const f of forms) keywords.set(f, kw);

	const weak = new Map<string, number>();
	for (const [n, forms] of Object.entries(WEAK_WORDS))
		for (const f of forms) weak.set(f, Number(n));
	for (const { word, n } of personal) {
		const w = normalize(word);
		if (!w || !Number.isInteger(n) || n < 0 || n > 100) continue;
		if (wordCount(w) > MAX_PHRASE_WORDS) continue;
		// Strong numbers and keywords always win over a personal word.
		if (numbers.has(w) || keywords.has(w)) continue;
		weak.set(w, n);
	}

	let maxWords = 1;
	for (const m of [numbers, keywords, weak])
		for (const k of m.keys()) maxWords = Math.max(maxWords, wordCount(k));
	return { numbers, keywords, weak, maxWords: Math.min(maxWords, MAX_PHRASE_WORDS) };
}

let defaultLexicon: Lexicon | null = null;
export function getDefaultLexicon(): Lexicon {
	return (defaultLexicon ??= buildLexicon());
}

/** Look up one normalized phrase. Strong number > keyword > weak. */
export function lookup(lexicon: Lexicon, phrase: string): LexItem | null {
	const n = lexicon.numbers.get(phrase);
	if (n !== undefined) return { kind: 'number', n, weak: false };
	const kw = lexicon.keywords.get(phrase);
	if (kw !== undefined) return { kind: 'keyword', kw };
	const w = lexicon.weak.get(phrase);
	if (w !== undefined) return { kind: 'number', n: w, weak: true };
	return null;
}

/** Closed grammar for Vosk: every accepted phrase once, plus "[unk]". */
export function vocabulary(personal: readonly PersonalMapping[] = []): string[] {
	const lex = buildLexicon(personal);
	const out = new Set<string>();
	for (const m of [lex.numbers, lex.keywords, lex.weak]) for (const k of m.keys()) out.add(k);
	out.add('[unk]');
	return [...out];
}
