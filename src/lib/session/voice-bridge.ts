import type { SetChannel, SetResult, VoiceIntent, VoicePhase } from '$lib/domain';
import type { SetCadencePayload } from '$lib/domain/ext-l9';
import type { SoundIdExt } from '$lib/domain/ext-sounds';
import type { SkipRestIntent } from '$lib/domain/ext-voice-fixes';
import { fmt, STR } from '$lib/ui/strings.fr';

/** No validation within this long after a posture change (spec 05, L8-01). */
export const POSE_LOCK_MS = 1500;
/** How long the keyword label (L-07) stays visible. */
export const KEYWORD_FLASH_MS = 1000;
/** How many heard numbers the transcript keeps. */
export const HEARD_NUMBERS = 3;
/** Minimum gap between two « not understood » sounds. */
export const NOT_UNDERSTOOD_MIN_MS = 3000;
/** How long a rejected number (« 14 ? ») stays on the posed screen. */
export const REJECTED_SHOW_MS = 1000;

type SessionPhase = 'idle' | 'set' | 'rest' | 'hold_ready' | 'hold' | 'pick' | 'summary';

/** The part of `SessionController` the bridge drives; the controller satisfies it structurally. */
export interface BridgeSession {
	readonly phase: SessionPhase;
	readonly paused: boolean;
	readonly resumePrompt: boolean;
	readonly sideSwitching: boolean;
	readonly holdCountingDown: boolean;
	readonly canCorrect: boolean;
	readonly draft: { reps: number | null };
	readonly current: { block: { blockId: string }; setIndex: number } | null;
	readonly lastSet: {
		eventId: string;
		blockId: string;
		setIndex: number;
		result: { mode: SetResult['mode']; reps: number | null };
	} | null;
	setDraft(patch: { reps?: number | null }): void;
	validate(
		values: { reps?: number | null },
		channel: SetChannel,
		voiceFilled: number[],
		cadence?: Omit<SetCadencePayload, 'setEventId'> | null
	): Promise<boolean>;
	correct(patch: { reps: number }, channel: SetChannel): Promise<boolean>;
	undo(channel: SetChannel): Promise<boolean>;
	skipRest(): Promise<boolean>;
	/** Seconds left of the rest (negative once past zero). */
	readonly restRemainingS?: number;
	startHold(): void;
	stopHold(channel: SetChannel): Promise<boolean>;
	cancelHold(): void;
	pulse?(p: 'stepper'): void;
}

/** The voice controller side: the bridge only tells it which phase the session is in. */
export interface BridgeVoice {
	setPhase(phase: VoicePhase, opts?: { keepCount?: boolean }): void;
	setRestStart?(open: boolean): void;
}

export interface BridgeDeps {
	session: BridgeSession;
	voice: BridgeVoice;
	sounds?: { play(id: SoundIdExt): void };
	/** Clock for the « not understood » throttle. Default: Date.now. */
	now?: () => number;
	/** Timer used for the keyword label. Default: setTimeout. Returns a cancel function. */
	schedule?: (fn: () => void, ms: number) => () => void;
	/**
	 * A set validated by voice. `uncertain`: the total was announced, reps were filled in, or a
	 * number was refused during the set; the cue « 8, c'est noté » is said only then.
	 */
	onVoiceSet?: (reps: number, uncertain: boolean) => void;
	/** A sheet is open over the session: what is said then is not for the app. */
	muted?: () => boolean;
}

export interface BridgeState {
	/** Reps counted by voice or `±` in the current set; null = nothing yet (the planned value shows in grey). */
	count: number | null;
	/** Last heard numbers, oldest first, filled-in ones included. */
	numbers: readonly number[];
	/** Bumped at each count step, so the UI can replay the pulse. */
	countSeq: number;
	/** Numbers filled in by the latest count step (M-04b). */
	filled: readonly number[];
	/** Keyword label on screen for 1 s (L-07), else null. */
	keyword: string | null;
	/** A number heard out of sequence and refused, shown 1 s as « 14 ? ». */
	rejected: { n: number; at: number } | null;
}

/** What the bridge reads from the session, taken in one go so a reactive effect tracks it. */
export interface PhaseSnapshot {
	phase: SessionPhase;
	blocked: boolean;
	sideSwitching: boolean;
	countingDown: boolean;
	canCorrect: boolean;
	setKey: string;
	restKey: string;
	lastKey: string;
	lastReps: number | null;
	/** The rest is past zero or in its last 10 s: « un » may start the set. */
	restOpen?: boolean;
	/** Listening is muted (a sheet is open). */
	muted?: boolean;
}

/** Voice phase that matches a session state (spec 04, "Vocabulaire et effets par phase"). */
export function voicePhaseFor(s: PhaseSnapshot): VoicePhase {
	if (s.blocked || s.muted) return 'idle';
	switch (s.phase) {
		case 'set':
			return s.sideSwitching ? 'idle' : 'set';
		case 'rest':
			return s.canCorrect ? 'correction' : 'rest';
		case 'hold_ready':
			// "go" already pressed: the countdown runs, "stop" cancels it
			return s.countingDown ? 'hold' : 'hold_ready';
		case 'hold':
			return 'hold';
		default:
			return 'idle';
	}
}

/** Timestamp before which a press must not validate after a posture change. */
export function lockUntil(changedAt: number): number {
	return changedAt + POSE_LOCK_MS;
}

export interface VoiceBridge {
	readonly state: BridgeState;
	subscribe(cb: (s: BridgeState) => void): () => void;
	snapshot(): PhaseSnapshot;
	/** Aligns the voice phase and the counter with the session. Idempotent per state. */
	apply(s: PhaseSnapshot, force?: boolean): void;
	sync(force?: boolean): void;
	handleIntent(intent: VoiceIntent): void;
	/** A strong number was heard out of sequence: shown beside the counter, soft sound. */
	rejectNumber(n: number): void;
	/** Speech that was neither a number nor a command: soft sound, at most once per 3 s. */
	notUnderstood(): void;
	/** `±` of the posed screen: adjusts the reps that "stop" or a long press will log. */
	adjust(delta: number): void;
	destroy(): void;
}

const MAX_REPS = 99;

export function createVoiceBridge(deps: BridgeDeps): VoiceBridge {
	const { session, voice, sounds } = deps;
	const schedule =
		deps.schedule ??
		((fn, ms) => {
			const id = setTimeout(fn, ms);
			return () => clearTimeout(id);
		});

	const now = deps.now ?? Date.now;
	let lastNotUnderstood = -Infinity;

	let state: BridgeState = {
		count: null,
		numbers: [],
		countSeq: 0,
		filled: [],
		keyword: null,
		rejected: null
	};
	const subs = new Set<(s: BridgeState) => void>();
	let lastKey = '';
	let restPos = '';
	let restReps: number | null = null;
	let filledAll: number[] = [];
	/** Time and filled reps of each count step of the set in progress (SetCadence). */
	let steps: { n: number; at: number; filled: number[] }[] = [];
	let announced = false;
	let refused = false;
	let startP: Promise<boolean> | null = null;
	/** Set whose count is kept while a sheet mutes the listening. */
	let mutedSet: string | null = null;
	let cancelFlash: (() => void) | null = null;
	let cancelRejected: (() => void) | null = null;

	function set(patch: Partial<BridgeState>) {
		state = { ...state, ...patch };
		for (const cb of [...subs]) cb(state);
	}

	function flash(text: string) {
		cancelFlash?.();
		set({ keyword: text });
		cancelFlash = schedule(() => {
			cancelFlash = null;
			set({ keyword: null });
		}, KEYWORD_FLASH_MS);
	}

	/** Offsets of reps 1 to n, only when every rep is covered exactly once by the count steps. */
	function cadenceOf(reps: number): Omit<SetCadencePayload, 'setEventId'> | null {
		const at = new Array<number | undefined>(reps).fill(undefined);
		for (const st of steps) {
			if (st.n > reps) return null;
			for (const k of [...st.filled, st.n]) if (k >= 1 && k <= reps) at[k - 1] = st.at;
		}
		if (at.some((x) => x === undefined) || reps < 1) return null;
		const t0 = at[0] as number;
		return {
			repOffsetsMs: (at as number[]).map((x) => Math.round(x - t0)),
			filled: [...new Set(filledAll)].filter((k) => k <= reps).sort((a, b) => a - b)
		};
	}

	function resetCount() {
		steps = [];
		filledAll = [];
		announced = false;
		refused = false;
		set({ count: null, numbers: [], filled: [] });
	}

	function plannedReps(): number | null {
		return session.draft.reps;
	}

	function snapshot(): PhaseSnapshot {
		const cur = session.current;
		const last = session.lastSet;
		return {
			phase: session.phase,
			blocked: session.paused || session.resumePrompt,
			sideSwitching: session.sideSwitching,
			countingDown: session.holdCountingDown,
			canCorrect: session.canCorrect,
			setKey: cur ? `${cur.block.blockId}:${cur.setIndex}` : '',
			restKey: last?.eventId ?? '',
			lastKey: last ? `${last.blockId}:${last.setIndex}` : '',
			lastReps: last?.result.reps ?? null,
			restOpen: session.phase === 'rest' && (session.restRemainingS ?? Infinity) <= 10,
			muted: deps.muted?.() ?? false
		};
	}

	function apply(s: PhaseSnapshot, force = false) {
		voice.setRestStart?.(!!s.restOpen && !s.blocked && !s.muted && s.phase === 'rest');
		const desired = voicePhaseFor(s);
		// what the last set holds now (corrections included), for an undo that comes later
		if (s.phase === 'rest') restReps = s.lastReps;
		const key = `${desired}|${s.phase === 'rest' ? s.restKey : s.setKey}|${s.sideSwitching}`;
		if (!force && key === lastKey) return;
		lastKey = key;
		if (s.phase === 'rest') restPos = s.lastKey;
		if (s.muted && s.phase === 'set') mutedSet = s.setKey;
		if (desired === 'set') {
			// The sheet closed on the same set: the count goes on where it was.
			const resumed = mutedSet === s.setKey;
			mutedSet = null;
			if (resumed) {
				voice.setPhase('set', { keepCount: true });
				return;
			}
			// Back on the set just logged (undo): keep what was counted.
			const undone = restPos !== '' && restPos === s.setKey;
			restPos = '';
			if (undone) {
				const reps = restReps ?? plannedReps();
				set({ count: reps, numbers: [], filled: [] });
				filledAll = [];
				steps = [];
				voice.setPhase('set', { keepCount: true });
			} else {
				resetCount();
				voice.setPhase('set');
			}
			return;
		}
		voice.setPhase(desired);
	}

	return {
		get state() {
			return state;
		},
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		snapshot,
		apply,
		sync(force = false) {
			apply(snapshot(), force);
		},
		handleIntent(intent) {
			if (deps.muted?.()) return;
			switch (intent.type) {
				case 'count': {
					if (startP) {
						// « un » started the set: wait for the rest to end, then count rep 1.
						void startP.then(() => {
							apply(snapshot());
							this.handleIntent(intent);
						});
						return;
					}
					if (session.phase !== 'set' || session.sideSwitching) return;
					announced = false;
					// Heard: the user can look away. Once per side, and again after « annule ».
					if (state.count === null) sounds?.play('first_rep');
					filledAll.push(...intent.filled);
					steps.push({ n: intent.n, at: now(), filled: intent.filled });
					session.setDraft({ reps: intent.n });
					set({
						count: intent.n,
						numbers: [...state.numbers, ...intent.filled, intent.n].slice(-HEARD_NUMBERS),
						countSeq: state.countSeq + 1,
						filled: intent.filled
					});
					return;
				}
				case 'announce_total': {
					if (session.phase !== 'set' || session.sideSwitching) return;
					announced = true;
					session.setDraft({ reps: intent.n });
					set({
						count: intent.n,
						numbers: [intent.n],
						countSeq: state.countSeq + 1,
						filled: []
					});
					return;
				}
				case 'validate': {
					if (session.phase !== 'set' || session.sideSwitching) return;
					const reps = session.draft.reps ?? state.count ?? 0;
					flash(fmt(STR['L-07'], { reps }));
					deps.onVoiceSet?.(reps, announced || filledAll.length > 0 || refused);
					void session.validate(
						{ reps },
						announced ? 'voice_announced' : 'voice_counted',
						[...filledAll],
						announced ? null : cadenceOf(reps)
					);
					return;
				}
				case 'reset_count': {
					if (session.phase !== 'set') return;
					flash('ANNULE');
					sounds?.play('keyword');
					resetCount();
					return;
				}
				case 'correct': {
					const last = session.lastSet;
					if (!last || last.result.mode === 'isometric' || last.result.reps === intent.n) return;
					void session.correct({ reps: intent.n }, 'voice_counted');
					return;
				}
				case 'undo': {
					flash('ANNULE');
					sounds?.play('cancel');
					void session.undo('voice_counted');
					return;
				}
				case 'skip_rest': {
					if (session.phase !== 'rest') return;
					flash('GO');
					sounds?.play('keyword');
					const chain = (intent as SkipRestIntent).start === true && !session.sideSwitching;
					startP = session
						.skipRest()
						.then((ok) => {
							// « go » during the rest before a hold also starts it (one word, not two).
							if (ok && chain && session.phase === 'hold_ready' && !session.sideSwitching)
								session.startHold();
							return ok;
						})
						.finally(() => {
							startP = null;
						});
					return;
				}
				case 'start_hold': {
					flash('GO');
					session.startHold();
					return;
				}
				case 'stop_hold': {
					flash('STOP');
					if (session.holdCountingDown) session.cancelHold();
					else void session.stopHold('voice_counted');
					return;
				}
				case 'cancel_hold': {
					flash('ANNULE');
					sounds?.play('keyword');
					session.cancelHold();
					return;
				}
			}
		},
		rejectNumber(n) {
			if (deps.muted?.() || session.phase !== 'set' || session.sideSwitching) return;
			refused = true;
			cancelRejected?.();
			set({ rejected: { n, at: now() } });
			cancelRejected = schedule(() => {
				cancelRejected = null;
				set({ rejected: null });
			}, REJECTED_SHOW_MS);
			this.notUnderstood();
		},
		notUnderstood() {
			const t = now();
			if (t - lastNotUnderstood < NOT_UNDERSTOOD_MIN_MS) return;
			lastNotUnderstood = t;
			sounds?.play('not_understood');
		},
		adjust(delta) {
			if (session.phase !== 'set') return;
			const next = Math.min(MAX_REPS, Math.max(0, (session.draft.reps ?? 0) + delta));
			session.setDraft({ reps: next });
			session.pulse?.('stepper');
			set({ count: next });
		},
		destroy() {
			cancelFlash?.();
			cancelRejected?.();
			subs.clear();
		}
	};
}
