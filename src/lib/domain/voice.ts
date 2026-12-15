/** Voice contracts. See spec/04-assistant-vocal.md. */

export type Keyword = 'stop' | 'go' | 'no' | 'undo';

/** One element recognised in an utterance. `weak` = homophone, valid only if expected. */
export type LexItem = { kind: 'number'; n: number; weak: boolean } | { kind: 'keyword'; kw: Keyword };

/** Personal mapping learned in S20, e.g. { word: "cette", n: 7 }. Always weak. */
export interface PersonalMapping {
  word: string;
  n: number;
}

export type VoicePhase =
  | 'idle' // not in a session step that listens
  | 'set' // counting reps
  | 'correction' // first 10 s after a set: numbers correct the total
  | 'rest'
  | 'hold_ready' // isometric, waiting for "go"
  | 'hold'; // isometric running, waiting for "stop"

export type VoiceIntent =
  | { type: 'count'; n: number; filled: number[] }
  | { type: 'announce_total'; n: number }
  | { type: 'validate' } // "stop" during a set; count may be 0 → planned value
  | { type: 'correct'; n: number }
  | { type: 'undo' } // "annule" in correction window
  | { type: 'reset_count' } // "annule" during a set
  | { type: 'skip_rest' }
  | { type: 'start_hold' }
  | { type: 'stop_hold' }
  | { type: 'cancel_hold' };

export type VoiceEngineId = 'vosk' | 'webspeech' | 'fake';

export type VoiceEngineErrorCode =
  | 'not_allowed'
  | 'audio_capture'
  | 'network'
  | 'model_missing'
  | 'model_load_failed'
  | 'unsupported'
  | 'aborted'
  | 'unknown';

export interface VoiceEngineHandlers {
  /** Utterance in progress; the full text so far (re-sent on each update). */
  onPartial(text: string): void;
  /** Utterance closed. The next partial starts a new utterance. */
  onFinal(text: string): void;
  onError(code: VoiceEngineErrorCode, detail?: string): void;
  /** Listening state changed (for the S22 overlay and restart logic). */
  onListening(listening: boolean): void;
}

export interface VoiceEngine {
  readonly id: VoiceEngineId;
  /** Can this engine run now (API present, model cached…)? */
  isReady(): Promise<boolean>;
  /** `vocabulary` = closed word list (used as grammar by Vosk, ignored by Web Speech). */
  start(vocabulary: readonly string[], handlers: VoiceEngineHandlers): Promise<void>;
  stop(): void;
}

export interface VoiceLogEntry {
  at: number;
  engine: VoiceEngineId;
  final: boolean;
  text: string;
  phase: VoicePhase;
  effect: string; // e.g. "count 7 (filled 6)", "ignored: weak 7 expected 3"
  latencyMs: number | null;
}
