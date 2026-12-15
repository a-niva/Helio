import type { Keyword, LexItem, PersonalMapping, VoiceIntent, VoicePhase } from '$lib/domain/voice';
import { createCounter } from './counter';
import { buildLexicon, type Lexicon } from './lexicon';
import { parse, weakWordOf } from './parser';

export const CORRECTION_WINDOW_MS = 10_000;

export interface VoiceSessionOptions {
	/** Prebuilt lexicon; otherwise built from `personal`. */
	lexicon?: Lexicon;
	personal?: readonly PersonalMapping[];
	correctionWindowMs?: number;
	initialPhase?: VoicePhase;
}

export interface FeedResult {
	intents: VoiceIntent[];
	/** Human-readable effects, one per notable event (for the voice journal). */
	log: string[];
	/** Count steps reached by this result, for the recognition stats (S20). */
	counted: CountedStep[];
}

export interface CountedStep {
	n: number;
	/** Numbers filled in silently before `n`. */
	filled: number;
	/** The word heard when `n` came from a homophone or personal word. */
	weakWord?: string;
}

export interface SetPhaseOptions {
	/** Entering `set`: keep the counter instead of restarting from 0. */
	keepCount?: boolean;
}

export interface VoiceSession {
	/** Phase decided by the host (tap, timer…). Time is always passed in, never read. */
	setPhase(phase: VoicePhase, now: number, opts?: SetPhaseOptions): void;
	/** One engine result (partial or final) with the full utterance text so far. */
	feed(text: string, isFinal: boolean, now: number): FeedResult;
	/** Let time pass without speech (expires the correction window). */
	tick(now: number): void;
	/** Clear counter and utterance state; the phase is kept. */
	reset(): void;
	getCount(): number;
	getPhase(): VoicePhase;
}

export function createVoiceSession(opts: VoiceSessionOptions = {}): VoiceSession {
	const lexicon = opts.lexicon ?? buildLexicon(opts.personal ?? []);
	const windowMs = opts.correctionWindowMs ?? CORRECTION_WINDOW_MS;
	const counter = createCounter();

	let phase: VoicePhase = opts.initialPhase ?? 'idle';
	let windowStart = 0;

	// Utterance state, cleared by a final result.
	let sentenceActive = false;
	let sentenceStartCur = 0;
	/** Items before this index were already handled (keywords run once). */
	let base = 0;
	/** Item count at the last result: what the host's phase changes have already consumed. */
	let seen = 0;
	/** A phase-changing keyword was executed: ignore the rest of the utterance. */
	let locked = false;
	const logged = new Set<string>();

	function closeSentence() {
		sentenceActive = false;
		sentenceStartCur = 0;
		base = 0;
		seen = 0;
		locked = false;
		logged.clear();
	}

	function tick(now: number) {
		if (phase === 'correction' && now - windowStart >= windowMs) phase = 'rest';
	}

	function setPhase(next: VoicePhase, now: number, o: SetPhaseOptions = {}) {
		tick(now);
		if (next === phase && next !== 'correction') return;
		phase = next;
		base = seen;
		if (next === 'set' && !o.keepCount) counter.reset();
		if (next === 'correction') windowStart = now;
	}

	function feed(text: string, isFinal: boolean, now: number): FeedResult {
		const intents: VoiceIntent[] = [];
		const log: string[] = [];
		const steps: CountedStep[] = [];
		tick(now);

		if (!sentenceActive) {
			sentenceActive = true;
			sentenceStartCur = counter.cur;
		}
		const items = parse(text, sentenceStartCur, lexicon);
		// Numbers after a "stop" belong to the next phase, not to this count.
		const stopAt = items.findIndex((it) => it.kind === 'keyword' && it.kw === 'stop');
		const counted = stopAt < 0 ? items : items.slice(0, stopAt);
		const sole = counted.filter((it) => it.kind === 'number').length === 1;

		const logOnce = (key: string, msg: string) => {
			if (logged.has(key)) return;
			logged.add(key);
			log.push(msg);
		};

		const keyword = (kw: Keyword) => {
			switch (phase) {
				case 'set':
					if (kw === 'stop' && counter.cur < 1) {
						log.push('ignored: stop at 0');
					} else if (kw === 'stop') {
						intents.push({ type: 'validate' });
						log.push(`stop → validate (${counter.cur})`);
						phase = 'correction';
						windowStart = now;
						locked = true;
					} else if (kw === 'undo') {
						counter.reset();
						intents.push({ type: 'reset_count' });
						log.push('annule → counter reset');
					} else log.push(`${kw} ignored (set)`);
					return;
				case 'correction':
					if (kw === 'undo') {
						intents.push({ type: 'undo' });
						log.push(`annule → undo (count ${counter.cur})`);
						phase = 'set';
						locked = true;
					} else log.push(`${kw} ignored (correction)`);
					return;
				case 'rest':
					if (kw === 'stop' || kw === 'go') {
						intents.push({ type: 'skip_rest' });
						log.push(`${kw} → skip rest`);
						phase = 'idle';
						locked = true;
					}
					return;
				case 'hold_ready':
					if (kw === 'go') {
						intents.push({ type: 'start_hold' });
						log.push('go → start hold');
						phase = 'hold';
						locked = true;
					}
					return;
				case 'hold':
					if (kw === 'stop') {
						intents.push({ type: 'stop_hold' });
						log.push('stop → stop hold');
						phase = 'idle';
						locked = true;
					} else if (kw === 'undo') {
						intents.push({ type: 'cancel_hold' });
						log.push('annule → cancel hold');
						phase = 'idle';
						locked = true;
					}
					return;
				default:
					return;
			}
		};

		const number = (item: Extract<LexItem, { kind: 'number' }>, i: number) => {
			if (phase === 'set') {
				const r = counter.step(item.n, item.weak, sole);
				if (r.type === 'count') {
					intents.push({ type: 'count', n: r.n, filled: r.filled });
					steps.push({
						n: r.n,
						filled: r.filled.length,
						weakWord: item.weak ? weakWordOf(item) : undefined
					});
					log.push(`count ${r.n}${r.filled.length ? ` (filled ${r.filled.join(', ')})` : ''}`);
				} else if (r.type === 'announce') {
					intents.push({ type: 'announce_total', n: r.n });
					log.push(`total announced ${r.n}`);
				} else if (!r.silent) logOnce(`${i}:${r.reason}`, `ignored: ${r.reason}`);
			} else if (phase === 'correction') {
				const prev = items[i - 1];
				const afterNo = prev?.kind === 'keyword' && prev.kw === 'no';
				if (item.n < 1 || item.n > 100) return;
				if (!afterNo) logOnce(`${i}:nonon`, `ignored: ${item.n} without "non" (correction)`);
				else if (item.n !== counter.cur) {
					intents.push({ type: 'correct', n: item.n });
					log.push(`correct ${item.n}`);
					counter.set(item.n);
				}
			}
		};

		for (let i = base; i < items.length && !locked; i++) {
			const item = items[i];
			if (item.kind === 'keyword') {
				base = i + 1;
				keyword(item.kw);
			} else {
				number(item, i);
				// Counting replays numbers (idempotent); other phases act once per number.
				if (phase !== 'set') base = i + 1;
			}
		}
		seen = items.length;
		if (isFinal) closeSentence();
		return { intents, log, counted: steps };
	}

	return {
		setPhase,
		feed,
		tick,
		reset() {
			counter.reset();
			closeSentence();
		},
		getCount: () => counter.cur,
		getPhase: () => phase
	};
}
