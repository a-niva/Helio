import type { CoachContext } from '../domain';
import type { CoachRequestExt, CoachResponseExt } from '../domain/ext-l5';
import type { CoachEngineX } from './engine';

/** Worker-side state: the context sent by the main thread. Pure, testable without a Worker. */
export interface WorkerState {
	ctx: CoachContext | null;
}

export function handleRequest(
	engine: CoachEngineX,
	state: WorkerState,
	req: CoachRequestExt
): CoachResponseExt {
	const { reqId } = req;
	try {
		if (req.type === 'init') {
			state.ctx = req.context;
			return { reqId, type: 'ready' };
		}
		if (req.type === 'update') {
			if (!state.ctx) throw new Error('context not initialised');
			const p = req.patch;
			const c = state.ctx;
			state.ctx = {
				now: p.now ?? c.now,
				events: p.events ?? (p.appendEvents ? [...c.events, ...p.appendEvents] : c.events),
				catalog: p.catalog ?? c.catalog,
				equipment: p.equipment ?? c.equipment,
				settings: p.settings ?? c.settings
			};
			return { reqId, type: 'ready' };
		}
		const ctx = state.ctx;
		if (!ctx) throw new Error('context not initialised');
		switch (req.type) {
			case 'planSession':
				return {
					reqId,
					type: 'planSession',
					plan: engine.planSession(ctx, {
						availableMin: req.availableMin,
						readiness: req.readiness
					})
				};
			case 'planSessionDetailed':
				return {
					reqId,
					type: 'planSessionDetailed',
					detail: engine.planSessionDetailed(ctx, {
						availableMin: req.availableMin,
						readiness: req.readiness
					})
				};
			case 'adjustAfterSet':
				return {
					reqId,
					type: 'adjustAfterSet',
					adjustments: engine.adjustAfterSet(ctx, req.sessionId, req.setEventId)
				};
			case 'alternatives':
				return {
					reqId,
					type: 'alternatives',
					alternatives: engine.alternatives(ctx, req.exerciseId, req.reason)
				};
			case 'recovery':
				return { reqId, type: 'recovery', recovery: engine.recovery(ctx) };
		}
	} catch (e) {
		return { reqId, type: 'error', message: e instanceof Error ? e.message : String(e) };
	}
}
