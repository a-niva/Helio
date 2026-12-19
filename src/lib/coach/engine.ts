import type {
	Alternative,
	CoachContext,
	CoachEngine,
	Readiness,
	RecoveryLevel,
	SessionPlan,
	SetAdjustment,
	SwapReason
} from '../domain';
import type { PlanDetail } from '../domain/ext-l5';
import { adjustAfterSet } from './decisions/adjust';
import { planDetailed } from './decisions/plan';
import { alternatives } from './decisions/swap';
import { createEnv, defaultPortFactory } from './env';
import type { PortFactory } from './ports';
import { ENGINE_VERSION } from './version';

export interface CoachEngineX extends CoachEngine {
	/** Same as `planSession`, with the suggestions the plan refers to. */
	planSessionDetailed(
		ctx: CoachContext,
		opts: { availableMin: number; readiness: Readiness | null; avoid?: readonly string[] }
	): PlanDetail;
}

export function createCoachEngine(portFactory: PortFactory = defaultPortFactory): CoachEngineX {
	const env = (ctx: CoachContext) => createEnv(ctx, portFactory);
	return {
		version: ENGINE_VERSION,
		planSessionDetailed: (ctx, opts) => planDetailed(env(ctx), opts),
		planSession(ctx, opts): SessionPlan {
			return planDetailed(env(ctx), opts).plan;
		},
		adjustAfterSet(ctx, sessionId, setEventId): SetAdjustment[] {
			return adjustAfterSet(env(ctx), sessionId, setEventId);
		},
		alternatives(ctx, exerciseId, reason: SwapReason | null): Alternative[] {
			return alternatives(env(ctx), exerciseId, reason);
		},
		recovery(ctx): Record<string, RecoveryLevel> {
			return { ...env(ctx).recovery() };
		}
	};
}

export const coachEngine: CoachEngineX = createCoachEngine();
export { ENGINE_VERSION };
