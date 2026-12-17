/** Monotone rep counter. See spec/04-assistant-vocal.md § Compteur. */

/** Largest jump filled in silently (e.g. "six… neuf" fills 7 and 8). */
export const MAX_FILL_JUMP = 3;

export type CounterResult =
	| { type: 'count'; n: number; filled: number[] }
	| { type: 'announce'; n: number }
	/** `silent`: a plain re-read of what is already counted; not worth a journal line. */
	| { type: 'ignored'; n: number; reason: string; silent: boolean };

/** Pure transition: apply one number to a counter at `cur`. */
export function stepCounter(
	cur: number,
	n: number,
	weak: boolean,
	soleNumber: boolean
): { cur: number; result: CounterResult } {
	if (n <= cur)
		return {
			cur,
			result: { type: 'ignored', n, reason: `${n} already counted (at ${cur})`, silent: true }
		};
	if (weak && n !== cur + 1)
		return {
			cur,
			result: {
				type: 'ignored',
				n,
				reason: `weak ${n} ignored (expected ${cur + 1})`,
				silent: false
			}
		};
	if (n === cur + 1) return { cur: n, result: { type: 'count', n, filled: [] } };
	if (n <= cur + MAX_FILL_JUMP) {
		const filled: number[] = [];
		for (let k = cur + 1; k < n; k++) filled.push(k);
		return { cur: n, result: { type: 'count', n, filled } };
	}
	if (cur === 0 && soleNumber) return { cur: n, result: { type: 'announce', n } };
	return {
		cur,
		result: { type: 'ignored', n, reason: `${n} ignored (expected ${cur + 1})`, silent: false }
	};
}

export interface Counter {
	readonly cur: number;
	/** Numbers filled in since the last reset. */
	readonly filled: readonly number[];
	step(n: number, weak: boolean, soleNumber: boolean): CounterResult;
	reset(): void;
	/** Force the value (corrections, undo). */
	set(n: number): void;
}

export function createCounter(initial = 0): Counter {
	let cur = initial;
	let filled: number[] = [];
	return {
		get cur() {
			return cur;
		},
		get filled() {
			return filled;
		},
		step(n, weak, soleNumber) {
			const r = stepCounter(cur, n, weak, soleNumber);
			cur = r.cur;
			if (r.result.type === 'count') filled = filled.concat(r.result.filled);
			return r.result;
		},
		reset() {
			cur = 0;
			filled = [];
		},
		set(n) {
			cur = n;
		}
	};
}

/** Two far numbers n, n+1 heard within this long re-anchor the counter (spec L5-4). */
export const RESYNC_WINDOW_MS = 4000;

export interface Resync {
	/**
	 * A strong number was rejected as too far. Returns the value to re-anchor on
	 * when it completes a consecutive pair `n, n+1` (n above `cur`) within the window.
	 * The pair must span two utterances (`sentence` differs): « sept huit » in one breath
	 * after a gap is not enough.
	 */
	offer(n: number, cur: number, now: number, sentence: number): number | null;
	clear(): void;
}

export function createResync(windowMs = RESYNC_WINDOW_MS): Resync {
	let pending: { n: number; at: number; sentence: number } | null = null;
	return {
		offer(n, cur, now, sentence) {
			if (pending && pending.n === n) return null;
			if (
				pending &&
				pending.sentence !== sentence &&
				n === pending.n + 1 &&
				pending.n > cur &&
				now - pending.at <= windowMs
			) {
				pending = null;
				return n;
			}
			pending = { n, at: now, sentence };
			return null;
		},
		clear() {
			pending = null;
		}
	};
}
