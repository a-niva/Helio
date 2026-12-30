import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type Journal } from '$lib/db';
import { createClockStore, type ClockStore } from '$lib/session/clock-store';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';
import { buildDemoPlan } from '$lib/session/demo-plan';

const MIN = 60_000;
let n = 0;
let t = 1_000_000;
let journal: Journal;
let store: ClockStore;
let saved: Map<string, string>;
const controllers: SessionController[] = [];

beforeEach(async () => {
	t = 1_000_000;
	saved = new Map();
	store = createClockStore(() => ({
		getItem: (k) => saved.get(k) ?? null,
		setItem: (k, v) => void saved.set(k, v),
		removeItem: (k) => void saved.delete(k)
	}));
	const database = new HelioDB(`clock-${n++}`);
	await database.open();
	journal = createJournal(database, { now: () => t });
});

afterEach(() => {
	for (const c of controllers.splice(0)) c.detach();
});

/** A new controller on the same journal and storage: what a page reload gives. */
async function load(): Promise<SessionController> {
	const c = createSessionController({
		journal,
		now: () => t,
		tickMs: 1_000_000_000,
		clockStore: store
	});
	controllers.push(c);
	await c.attach();
	return c;
}

const plan = () => buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t);

async function resting(): Promise<SessionController> {
	const c = await load();
	await c.startSession(plan());
	await c.validate();
	return c;
}

describe('clock adjustments survive a reload', () => {
	it('keeps the paused time and the shifted rest', async () => {
		const a = await resting();
		t += 15_000;
		a.pause();
		t += 10 * MIN;
		a.resume();
		const b = await load();
		expect(b.paused).toBe(false);
		expect(b.elapsedMs).toBe(a.elapsedMs);
		expect(b.elapsedMs).toBe(15_000);
		expect(b.restRemainingS).toBe(60);
		expect(b.phase).toBe('rest');
	});

	it('restores a pause in progress', async () => {
		const a = await resting();
		t += 15_000;
		a.pause();
		t += 40 * MIN;
		const b = await load();
		expect(b.paused).toBe(true);
		expect(b.pauseOpen).toBe(true);
		expect(b.resumePrompt).toBe(false);
		expect(b.elapsedMs).toBe(15_000);
		expect(b.restRemainingS).toBe(60);
		b.resume();
		expect(b.elapsedMs).toBe(15_000);
		expect(b.restRemainingS).toBe(60);
	});

	it('does not count twice a pause taken before a long absence', async () => {
		const a = await resting();
		a.pause();
		t += 10 * MIN;
		a.resume();
		t += 35 * MIN;
		const b = await load();
		expect(b.resumePrompt).toBe(true);
		b.resumeFromAway();
		expect(b.elapsedMs).toBe(0);
	});

	it('does not ask to resume right after a long pause', async () => {
		const a = await resting();
		a.pause();
		t += 45 * MIN;
		a.resume();
		t += 1000;
		expect((await load()).resumePrompt).toBe(false);
	});

	it.each(['finish', 'abandon'] as const)(
		'is cleared on %s',
		async (end) => {
			const a = await resting();
			a.pause();
			t += MIN;
			a.resume();
			expect(saved.size).toBe(1);
			if (end === 'finish') await a.finish();
			else {
				await a.abandon();
				await new Promise((r) => setTimeout(r, 5200));
			}
			expect(a.session).toBeNull();
			expect(saved.size).toBe(0);
		},
		10_000
	);

	it('does not leak into the next session', async () => {
		const a = await resting();
		a.pause();
		t += 5 * MIN;
		a.resume();
		await a.finish();
		t += 4 * 60 * MIN;
		await a.startSession({ ...plan(), sessionId: 'next' });
		t += 2000;
		a.tick();
		expect(a.elapsedMs).toBe(2000);
	});

	it('ignores the adjustments of another session and unreadable data', async () => {
		await resting();
		store.write('other', {
			pausedTotalMs: 5000,
			restShift: { setId: '', ms: 0 },
			pausedAt: t,
			adjustedAt: 0
		});
		expect((await load()).paused).toBe(false);
		for (const key of saved.keys()) saved.set(key, '{oops');
		expect((await load()).elapsedMs).toBe(0);
	});
});
