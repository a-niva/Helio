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
