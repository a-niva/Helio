import type { Equipment, Exercise, ProgressionRung } from './catalog';
import type { HelioEvent } from './events';
import type { Readiness, SessionPlan, SwapReason } from './session';
import type { Settings } from './settings';

export type SuggestionField =
  | 'load'
  | 'reps'
  | 'hold'
  | 'sets'
  | 'rest'
  | 'tempo'
  | 'variant'
  | 'deload'
  | 'frequency';

export interface ExplanationDatum {
  label: string; // "12 déc."
  value: string; // "24 kg × 12 · 12 · 12"
  note: string | null; // "rés. 3"
}

export interface Suggestion {
  id: string;
  exerciseId: string | null;
  sessionId: string | null;
  field: SuggestionField;
  value: unknown;
  previous: unknown;
  /** Template key, e.g. "load.capped.tempo". */
  reasonKey: string;
  /** Rendered French sentence, < 25 words. */
  reason: string;
  data: ExplanationDatum[];
  confidence: 1 | 2 | 3 | 4 | 5;
  rung: ProgressionRung | null;
  engineVersion: string;
}

/** Change applied to the remaining sets of a block during a session. */
export interface SetAdjustment {
  blockId: string;
  setIndex: number;
  suggestion: Suggestion;
}

export interface Alternative {
  exerciseId: string;
  rank: number;
  why: string; // short French sentence
  startingSuggestion: Suggestion;
}

export type RecoveryLevel = 0 | 1 | 2; // 0 = recovered, 2 = still loaded

/** Everything the pure coach functions need. The worker builds it from Dexie. */
export interface CoachContext {
  now: number;
  events: readonly HelioEvent[];
  catalog: readonly Exercise[];
  equipment: Equipment;
  settings: Settings;
}

/** Pure, deterministic engine. Same context → same output. */
export interface CoachEngine {
  readonly version: string;
  planSession(
    ctx: CoachContext,
    opts: { availableMin: number; readiness: Readiness | null }
  ): SessionPlan;
  adjustAfterSet(ctx: CoachContext, sessionId: string, setEventId: string): SetAdjustment[];
  alternatives(ctx: CoachContext, exerciseId: string, reason: SwapReason | null): Alternative[];
  recovery(ctx: CoachContext): Record<string, RecoveryLevel>; // keyed by Muscle
}

/** Worker protocol mirroring CoachEngine. */
export type CoachRequest =
  | { reqId: number; type: 'planSession'; availableMin: number; readiness: Readiness | null }
  | { reqId: number; type: 'adjustAfterSet'; sessionId: string; setEventId: string }
  | { reqId: number; type: 'alternatives'; exerciseId: string; reason: SwapReason | null }
  | { reqId: number; type: 'recovery' };

export type CoachResponse =
  | { reqId: number; type: 'planSession'; plan: SessionPlan }
  | { reqId: number; type: 'adjustAfterSet'; adjustments: SetAdjustment[] }
  | { reqId: number; type: 'alternatives'; alternatives: Alternative[] }
  | { reqId: number; type: 'recovery'; recovery: Record<string, RecoveryLevel> }
  | { reqId: number; type: 'error'; message: string };
