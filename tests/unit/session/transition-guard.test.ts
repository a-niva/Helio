import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type Journal } from '$lib/db';
import { buildDemoPlan } from '$lib/session/demo-plan';
import {
	createSessionController,
	TRANSITION_GUARD_MS,
	type SessionController
} from '$lib/session/controller.svelte';

let n = 0;
const t = 7_000_000;
let journal: Journal;
let c: SessionController;
type Wrap = (fn: () => void | Promise<void>) => Promise<void>;
let transition: ReturnType<typeof vi.fn<Wrap>>;

async function mk(wrapper: Wrap) {
	transition = vi.fn<Wrap>(wrapper);
	c = createSessionController({ journal, now: () => t, tickMs: 1_000_000, transition });
	await c.attach();
	await c.startSession(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: true }));
	transition.mockClear();
}

beforeEach(() => {
	journal = createJournal(new HelioDB(`guard-${n++}`));
});
afterEach(() => {
	vi.useRealTimers();
	c.detach?.();
});

describe('phase transition guard (L7)', () => {
	it('is 400 ms: a stuck view transition does not hold the loop longer', async () => {
		expect(TRANSITION_GUARD_MS).toBe(400);
		// Fake timers go on once the journal write is done, right when the guard timer is created.
		await mk(() => {
			if (!vi.isFakeTimers()) vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
			return new Promise<void>(() => {}); // never runs the update, never ends
		});
		let done = false;
		const p = c.validate().then(() => (done = true));
		await vi.waitFor(() => expect(transition).toHaveBeenCalled(), { interval: 1 });
		await vi.advanceTimersByTimeAsync(TRANSITION_GUARD_MS - 50);
		expect(done).toBe(false);
		await vi.advanceTimersByTimeAsync(100);
		await p;
		expect(done).toBe(true);
		expect(c.phase).toBe('rest');
	});

	it('skips the phase transition while a rep count is pending, then resumes', async () => {
		await mk(async (fn) => void (await fn()));
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		c.setDraft({ reps: 10 });
		expect(c.repCountPending).toBe(true);
		await c.validate();
		expect(transition).not.toHaveBeenCalled();
		expect(c.phase).toBe('rest');
		await vi.advanceTimersByTimeAsync(TRANSITION_GUARD_MS + 1);
		expect(c.repCountPending).toBe(false);
		await c.skipRest();
		expect(transition).toHaveBeenCalledTimes(1);
	});
});
