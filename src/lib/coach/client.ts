import type {
	Alternative,
	CoachContext,
	Readiness,
	RecoveryLevel,
	SetAdjustment,
	SwapReason
} from '../domain';
import type { CoachRequestExt, CoachResponseExt, ContextPatch, PlanDetail } from '../domain/ext-l5';
import type { SessionPlan } from '../domain';

/** The part of a Worker the client relies on (also implemented by test doubles). */
export interface WorkerLike {
	postMessage(msg: CoachRequestExt): void;
	addEventListener(type: 'message', cb: (e: MessageEvent<CoachResponseExt>) => void): void;
	terminate?(): void;
}

type Distribute<T> = T extends unknown ? Omit<T, 'reqId'> : never;

export class CoachClient {
	private nextId = 1;
	private pending = new Map<
		number,
		{ resolve: (r: CoachResponseExt) => void; reject: (e: Error) => void }
	>();

	constructor(private readonly worker: WorkerLike) {
		worker.addEventListener('message', (e) => {
			const res = e.data;
			const p = this.pending.get(res.reqId);
			if (!p) return;
			this.pending.delete(res.reqId);
			if (res.type === 'error') p.reject(new Error(res.message));
			else p.resolve(res);
		});
	}

	private call<T extends CoachResponseExt['type']>(
		req: Distribute<CoachRequestExt>,
		type: T
	): Promise<Extract<CoachResponseExt, { type: T }>> {
		const reqId = this.nextId++;
		return new Promise((resolve, reject) => {
			this.pending.set(reqId, {
				resolve: (r) => resolve(r as Extract<CoachResponseExt, { type: T }>),
				reject
			});
			this.worker.postMessage({ ...req, reqId } as CoachRequestExt);
		}).then((r) => {
			const res = r as CoachResponseExt;
			if (res.type !== type) throw new Error(`unexpected response ${res.type}`);
			return res as Extract<CoachResponseExt, { type: T }>;
		});
	}

	async init(context: CoachContext): Promise<void> {
		await this.call({ type: 'init', context }, 'ready');
	}
	async update(patch: ContextPatch): Promise<void> {
		await this.call({ type: 'update', patch }, 'ready');
	}
	async planSession(availableMin: number, readiness: Readiness | null): Promise<SessionPlan> {
		return (await this.call({ type: 'planSession', availableMin, readiness }, 'planSession')).plan;
	}
	async planSessionDetailed(
		availableMin: number,
		readiness: Readiness | null
	): Promise<PlanDetail> {
		return (
			await this.call(
				{ type: 'planSessionDetailed', availableMin, readiness },
				'planSessionDetailed'
			)
		).detail;
	}
	async adjustAfterSet(sessionId: string, setEventId: string): Promise<SetAdjustment[]> {
		return (await this.call({ type: 'adjustAfterSet', sessionId, setEventId }, 'adjustAfterSet'))
			.adjustments;
	}
	async alternatives(exerciseId: string, reason: SwapReason | null): Promise<Alternative[]> {
		return (await this.call({ type: 'alternatives', exerciseId, reason }, 'alternatives'))
			.alternatives;
	}
	async recovery(): Promise<Record<string, RecoveryLevel>> {
		return (await this.call({ type: 'recovery' }, 'recovery')).recovery;
	}
	terminate(): void {
		this.worker.terminate?.();
	}
}

/** Creates the client over the real Web Worker (browser only). */
export function createCoachClient(): CoachClient {
	const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
	return new CoachClient(w as unknown as WorkerLike);
}
