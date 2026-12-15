import { beforeAll, describe, expect, it } from 'vitest';
import { CoachClient, type WorkerLike } from '../../../src/lib/coach/client';
import { createCoachEngine, coachEngine } from '../../../src/lib/coach/engine';
import { handleRequest, type WorkerState } from '../../../src/lib/coach/protocol';
import type { CoachRequestExt, CoachResponseExt } from '../../../src/lib/domain/ext-l5';
import { MODEL_VERSION } from '../../../src/lib/coach/estimators/model';
import { createEnv } from '../../../src/lib/coach/env';
import { SCENARIOS, runSim, type SimResult } from './sim';

const engine = createCoachEngine();
let sim: SimResult;

beforeAll(() => {
	sim = runSim(SCENARIOS.progression, engine);
}, 60_000);

describe('determinism', () => {
	it('replays a whole 6-month journal to identical events, plans and suggestions', () => {
		const again = runSim(SCENARIOS.progression, createCoachEngine());
		expect(again.events).toEqual(sim.events);
		expect(again.sessions).toEqual(sim.sessions);
	});

	it('gives the same answers whatever the instance or the call order', () => {
		const ctx = sim.ctxAt(40);
		const a = engine.planSessionDetailed(ctx, { availableMin: 40, readiness: 'tired' });
		engine.alternatives(ctx, 'one-arm-row', 'too_hard');
		engine.recovery(ctx);
		const b = createCoachEngine().planSessionDetailed(ctx, {
			availableMin: 40,
			readiness: 'tired'
		});
		expect(a).toEqual(b);
		expect(engine.recovery(ctx)).toEqual(engine.recovery({ ...ctx, events: [...ctx.events] }));
		expect(engine.version).toBe(MODEL_VERSION);
	});
});

describe('performance', () => {
	it('recomputes after a set in under 20 ms on 6 months of journal, cold cache included', () => {
		const last = sim.sessions[sim.sessions.length - 1];
		const set = [...sim.events].reverse().find((e) => e.type === 'SetLogged')!;
		const times: number[] = [];
		for (let i = 0; i < 30; i++) {
			const ctx = { ...sim.finalCtx(), events: [...sim.events] };
			const t0 = performance.now();
			engine.adjustAfterSet(ctx, last.sessionId, set.id);
			times.push(performance.now() - t0);
		}
		times.sort((a, b) => a - b);
		expect(times[Math.floor(times.length * 0.9)]).toBeLessThan(20);
	});

	it('replays a year of journal into the model state in under 50 ms (journal build included)', () => {
		const year = runSim({ ...SCENARIOS.progression, weeks: 52 }, engine);
		const times: number[] = [];
		for (let i = 0; i < 10; i++) {
			const ctx = { ...year.finalCtx(), events: [...year.events] };
			const t0 = performance.now();
			createEnv(ctx).models();
			times.push(performance.now() - t0);
		}
		times.sort((a, b) => a - b);
		expect(year.sessions.length).toBeGreaterThanOrEqual(150);
		expect(times[Math.floor(times.length * 0.5)]).toBeLessThan(50);
	}, 60_000);

	it('plans a session in well under 200 ms on 6 months of journal', () => {
		const ctx = { ...sim.finalCtx(), events: [...sim.events] };
		const t0 = performance.now();
		engine.planSession(ctx, { availableMin: 45, readiness: null });
		expect(performance.now() - t0).toBeLessThan(200);
	});
});

class FakeWorker implements WorkerLike {
	private cbs: ((e: MessageEvent<CoachResponseExt>) => void)[] = [];
	state: WorkerState = { ctx: null };
	postMessage(msg: CoachRequestExt) {
		const res = handleRequest(coachEngine, this.state, msg);
		queueMicrotask(() =>
			this.cbs.forEach((cb) => cb({ data: res } as MessageEvent<CoachResponseExt>))
		);
	}
	addEventListener(_t: 'message', cb: (e: MessageEvent<CoachResponseExt>) => void) {
		this.cbs.push(cb);
	}
}

describe('worker protocol and client', () => {
	it('answers every request of the contract through typed promises', async () => {
		const client = new CoachClient(new FakeWorker());
		const ctx = sim.ctxAt(30);
		await client.init(ctx);
		const plan = await client.planSession(45, null);
		expect(plan).toEqual(engine.planSession(ctx, { availableMin: 45, readiness: null }));
		const detail = await client.planSessionDetailed(45, 'tired');
		expect(detail.plan.sessionId).toBeTruthy();
		const rec = await client.recovery();
		expect(rec).toEqual(engine.recovery(ctx));
		const alts = await client.alternatives('one-arm-row', null);
		expect(alts.length).toBeGreaterThan(0);
		const set = [...ctx.events].reverse().find((e) => e.type === 'SetLogged')!;
		const sessionId = (set.payload as { sessionId: string }).sessionId;
		expect(await client.adjustAfterSet(sessionId, set.id)).toEqual(
			engine.adjustAfterSet(ctx, sessionId, set.id)
		);
	});

	it('matches replies to their reqId when requests overlap, and applies context updates', async () => {
		const client = new CoachClient(new FakeWorker());
		await client.init(sim.ctxAt(10));
		const [a, b] = await Promise.all([client.planSession(30, null), client.recovery()]);
		expect(a.blocks.length).toBeGreaterThan(0);
		expect(Object.keys(b)).toHaveLength(8);
		await client.update({ events: sim.ctxAt(50).events, now: sim.sessions[50].at });
		const c = await client.planSession(30, null);
		expect(c).toEqual(engine.planSession(sim.ctxAt(50), { availableMin: 30, readiness: null }));
	});

	it('rejects with the engine error when the context is missing', async () => {
		const client = new CoachClient(new FakeWorker());
		await expect(client.planSession(30, null)).rejects.toThrow('context not initialised');
	});
});
