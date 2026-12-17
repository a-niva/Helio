import type { VoiceEngineHandlers, VoiceLogEntry } from './voice';
import type {
	CoachContext,
	CoachRequest,
	CoachResponse,
	Readiness,
	SessionPlan,
	Suggestion
} from './index';

/** A session plan with the suggestions its sets refer to (`PlannedSet.suggestionId`). */
export interface PlanDetail {
	plan: SessionPlan;
	suggestions: Suggestion[];
}

/** Extensions of the worker protocol (the base protocol in coach.ts is frozen). */
export type CoachRequestExt =
	| CoachRequest
	| {
			reqId: number;
			type: 'planSessionDetailed';
			availableMin: number;
			readiness: Readiness | null;
	  }
	| { reqId: number; type: 'init'; context: CoachContext }
	| { reqId: number; type: 'update'; patch: ContextPatch };

export type CoachResponseExt =
	| CoachResponse
	| { reqId: number; type: 'planSessionDetailed'; detail: PlanDetail }
	| { reqId: number; type: 'ready' };

/** Incremental update of the context held by the worker. */
export interface ContextPatch {
	now?: number;
	/** Replaces the whole journal. */
	events?: CoachContext['events'];
	/** Appended to the journal. */
	appendEvents?: CoachContext['events'];
	catalog?: CoachContext['catalog'];
	equipment?: CoachContext['equipment'];
	settings?: CoachContext['settings'];
}

/**
 * Journal conventions the coach model relies on (ml/MODELE.md section 8); no new event field is needed.
 * - `SetResult.rir`: null = reserve not declared; 0 to 3 = exact reserve; 4 or more = the "4+" pill, a lower bound.
 * - Target reps of a set: `PlannedSet.plannedReps` (set by set), read through `EffSet.planned`.
 * - Rank of the set in the exercise: `SetLogged.setIndex`. Rest taken: `RestEnded.actualS` after the previous set.
 */
export const RIR_FOUR_PLUS = 4;

// ----- Voix v2 (lot L5 of the refonte) -----

/** Per-set summary written to the voice journal at validation. */
export interface VoiceSetSummary {
	countedByVoice: number;
	filled: number;
	ignored: number;
	notUnderstood: number;
	final: number;
	firstCountAt: number | null;
	repAts: number[];
	stopAt: number;
	validatedAt: number;
}

export type VoiceLogEntryL5 = VoiceLogEntry & { summary?: VoiceSetSummary };

export interface WordConfidence {
	word: string;
	conf: number;
}

/** Optional observation hook: word confidences of a final result (Vosk with `setWords`). */
export interface VoiceEngineHandlersL5 extends VoiceEngineHandlers {
	onWords?(words: readonly WordConfidence[]): void;
}
