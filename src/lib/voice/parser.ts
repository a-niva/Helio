import type { LexItem } from '$lib/domain/voice';
import { getDefaultLexicon, lookup, normalize, type Lexicon } from './lexicon';

const MAX_NUMBER = 100;

const rawWords = new WeakMap<LexItem, string>();
/** Normalized word(s) a weak number item was matched from (undefined otherwise). */
export function weakWordOf(item: LexItem): string | undefined {
	return rawWords.get(item);
}

/** Split a run of digits as the consecutive numbers following `from` ("123" from 0 → 1,2,3). */
function splitConsecutive(s: string, from: number): number[] | null {
	const parts: number[] = [];
	let k = from + 1;
	let rest = s;
	while (rest.length > 0) {
		const p = String(k);
		if (k > MAX_NUMBER || !rest.startsWith(p)) return null;
		parts.push(k++);
		rest = rest.slice(p.length);
	}
	return parts.length >= 2 ? parts : null;
}

/**
 * Numbers hidden in a digit token. A small raw number is kept as is when it is
 * the announced total (nothing counted yet) or a plausible next count; otherwise
 * a consecutive split is tried first. Raw numbers above 100 are dropped.
 */
function readDigits(s: string, running: number): number[] {
	const raw = Number(s);
	if (s.length >= 2) {
		const plausible = raw <= MAX_NUMBER && (running === 0 || (raw > running && raw <= running + 3));
		if (plausible) return [raw];
		const split = splitConsecutive(s, running);
		if (split) return split;
	}
	return raw <= MAX_NUMBER ? [raw] : [];
}

/**
 * Parse an utterance into numbers and keywords. `cur` is the counter value at
 * the start of the utterance (used to disambiguate digits and "quatre vingt"
 * followed by "quatre vingt un"). Unknown words are dropped.
 */
export function parse(
	text: string,
	cur: number,
	lexicon: Lexicon = getDefaultLexicon()
): LexItem[] {
	const tokens = normalize(text).split(' ').filter(Boolean);
	const out: LexItem[] = [];
	let running = cur;

	for (let i = 0; i < tokens.length;) {
		if (/^\d+$/.test(tokens[i])) {
			for (const n of readDigits(tokens[i], running)) {
				out.push({ kind: 'number', n, weak: false });
				running = n;
			}
			i++;
			continue;
		}

		const found: { item: LexItem; len: number }[] = [];
		for (let len = Math.min(lexicon.maxWords, tokens.length - i); len >= 1; len--) {
			const item = lookup(lexicon, tokens.slice(i, i + len).join(' '));
			if (item) found.push({ item, len });
		}
		if (found.length === 0) {
			i++;
			continue;
		}

		// Longest match wins, unless it is implausible and a shorter one is exactly the next count.
		let pick = found[0];
		if (pick.item.kind === 'number' && found.length > 1) {
			const n = pick.item.n;
			if (!(n > running && n <= running + 3)) {
				const exact = found.find((f) => f.item.kind === 'number' && f.item.n === running + 1);
				if (exact) pick = exact;
			}
		}

		if (pick.item.kind === 'number' && pick.item.weak)
			rawWords.set(pick.item, tokens.slice(i, i + pick.len).join(' '));
		out.push(pick.item);
		if (pick.item.kind === 'number') {
			if (!pick.item.weak || pick.item.n === running + 1) running = pick.item.n;
		} else if (pick.item.kw === 'undo') running = 0;
		i += pick.len;
	}
	return out;
}
