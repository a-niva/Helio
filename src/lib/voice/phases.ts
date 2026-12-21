import type { Keyword, LexItem, PersonalMapping, VoiceIntent, VoicePhase } from '$lib/domain/voice';
import type { SkipRestIntent } from '$lib/domain/ext-voice-fixes';
import { createCounter, createResync } from './counter';
import { buildLexicon, type Lexicon } from './lexicon';
import { parse, weakWordOf } from './parser';

export const CORRECTION_WINDOW_MS = 10_000;
/** « stop » only validates if a rep was counted less than this long ago. */
export const STOP_FRESH_MS = 8000;
/** After a keyword is executed, further keywords are ignored for this long. */
export const KEYWORD_COOLDOWN_MS = 800;

/** What happened during one set, handed out with the `validate` intent (voice journal). */
export interface SetStats {
	countedByVoice: number;
	filled: number;
	/** Rejected numbers, stale or repeated keywords. */
	ignored: number;
	final: number;
	firstCountAt: number | null;
	/** Time of every counted rep (resyncs included). */
	repAts: number[];
	stopAt: number;
}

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
	/** Strong numbers rejected as out of sequence (shown « 14 ? » on the posed screen). */
	rejected: number[];
	/** Set on the result that carries a `validate` intent. */
	summary?: SetStats;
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
	/**
	 * Rest only: while open (past zero or in the last 10 s), a strong « un » starts the set and
	 * counts rep 1. Everything else said during the rest stays ignored.
	 */
	setRestStart(open: boolean): void;
	/** Clear counter and utterance state; the phase is kept. */
	reset(): void;
	getCount(): number;
	getPhase(): VoicePhase;
}

export function createVoiceSession(opts: VoiceSessionOptions = {}): VoiceSession {
	const lexicon = opts.lexicon ?? buildLexicon(opts.personal ?? []);
	const windowMs = opts.correctionWindowMs ?? CORRECTION_WINDOW_MS;
	const counter = createCounter();
	const resync = createResync();

	let phase: VoicePhase = opts.initialPhase ?? 'idle';
	let windowStart = 0;
	let lastRepAt: number | null = null;
	let sentenceId = 0;
	let lastKeywordAt = -Infinity;
	let stats = newStats();
	let restStartOpen = false;

	function newStats() {
		return {
			countedByVoice: 0,
			filled: 0,
			ignored: 0,
			firstCountAt: null as number | null,
			repAts: [] as number[]
		};
	}

	function resetStats() {
		lastRepAt = null;
		resync.clear();
		stats = newStats();
	}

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
		sentenceId++;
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
		if (next === 'set' && !o.keepCount) {
			counter.reset();
			resetStats();
		} else if (next === 'set') lastRepAt = now;
		if (next === 'correction') windowStart = now;
	}

	function feed(text: string, isFinal: boolean, now: number): FeedResult {
		const intents: VoiceIntent[] = [];
		const log: string[] = [];
		const steps: CountedStep[] = [];
		const rejected: number[] = [];
		let summary: SetStats | undefined;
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
			if (kw !== 'no' && now - lastKeywordAt < KEYWORD_COOLDOWN_MS) {
				log.push(`ignored: ${kw} cooldown`);
				stats.ignored++;
				return;
			}
			const before = intents.length;
			run(kw);
			if (intents.length > before) lastKeywordAt = now;
		};

		const endRest = (kw: 'stop' | 'go') => {
			const intent: SkipRestIntent =
				kw === 'go' ? { type: 'skip_rest', start: true } : { type: 'skip_rest' };
			intents.push(intent);
			log.push(`${kw} → skip rest`);
			phase = 'idle';
			locked = true;
		};

		const run = (kw: Keyword) => {
			switch (phase) {
				case 'set':
					if (kw === 'stop' && counter.cur < 1) {
						log.push('ignored: stop at 0');
					} else if (kw === 'stop' && (lastRepAt === null || now - lastRepAt >= STOP_FRESH_MS)) {
						const s = lastRepAt === null ? 0 : (now - lastRepAt) / 1000;
						log.push(`ignored: stop stale (${s.toFixed(1)} s)`);
						stats.ignored++;
					} else if (kw === 'stop') {
						intents.push({ type: 'validate' });
						summary = { ...stats, repAts: [...stats.repAts], final: counter.cur, stopAt: now };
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
					} else if (kw === 'stop' || kw === 'go') endRest(kw);
					else log.push(`${kw} ignored (correction)`);
					return;
				case 'rest':
					if (kw === 'stop' || kw === 'go') endRest(kw);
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
			const prevItem = items[i - 1];
			const afterNo = prevItem?.kind === 'keyword' && prevItem.kw === 'no';
			if (phase === 'rest' && restStartOpen && item.n === 1 && !item.weak && !afterNo) {
				intents.push({ type: 'skip_rest' });
				log.push('un → start set');
				counter.reset();
				resetStats();
				phase = 'set';
				lastRepAt = now;
			}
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
					lastRepAt = now;
					resync.clear();
					stats.countedByVoice++;
					stats.filled += r.filled.length;
					stats.firstCountAt ??= now;
					stats.repAts.push(now);
				} else if (r.type === 'announce') {
					intents.push({ type: 'announce_total', n: r.n });
					lastRepAt = now;
					log.push(`total announced ${r.n}`);
				} else if (!r.silent) {
					const key = `${i}:${r.reason}`;
					const first = !logged.has(key);
					logOnce(key, `ignored: ${r.reason}`);
					if (first) stats.ignored++;
					if (!item.weak) {
						const to = resync.offer(r.n, counter.cur, now, sentenceId);
						if (to !== null) {
							counter.set(to);
							intents.push({ type: 'count', n: to, filled: [] });
							log.push(`resync ${to}`);
							lastRepAt = now;
							stats.countedByVoice++;
							stats.firstCountAt ??= now;
							stats.repAts.push(now);
						} else if (first) rejected.push(r.n);
					}
				}
			} else if (phase === 'correction' || phase === 'rest') {
				if (item.n < 1 || item.n > 100) return;
				if (!afterNo) {
					if (phase === 'correction')
						logOnce(`${i}:nonon`, `ignored: ${item.n} without "non" (correction)`);
				} else if (item.n !== counter.cur) {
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
		return { intents, log, counted: steps, rejected, summary };
	}

	return {
		setPhase,
		feed,
		tick,
		setRestStart(open) {
			restStartOpen = open;
		},
		reset() {
			counter.reset();
			resetStats();
			closeSentence();
		},
		getCount: () => counter.cur,
		getPhase: () => phase
	};
}
