import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type Journal, type SessionState } from '$lib/db';
import { buildDemoPlan } from '$lib/session/demo-plan';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';
import { exerciseProgress, headerState, micAlert, micShown } from '$lib/session/header';

type B = { id: string; ex: string; planned: number; logged: number; skipped?: boolean };

/** Minimal SessionState: only what exerciseProgress reads. */
function state(blocks: B[]): SessionState {
	const bs = blocks.map((b) => ({
		block: { blockId: b.id, exerciseId: b.ex, sets: Array(b.planned).fill({}) },
		sets: Array.from({ length: b.logged }, (_, i) => ({ setIndex: i })),
		skipped: !!b.skipped,
		swappedFrom: null
	}));
	const at = bs.findIndex((b) => !b.skipped && b.sets.length < b.block.sets.length);
	return {
		blocks: bs,
		position:
			at < 0
				? null
				: { blockId: bs[at].block.blockId, blockIndex: at, setIndex: bs[at].sets.length }
	} as unknown as SessionState;
}

describe('exerciseProgress (pure)', () => {
	it('free session: open-ended, the label counts the exercise being picked', () => {
		const s = {
			...state([
				{ id: 'x1', ex: 'a', planned: 2, logged: 2 },
				{ id: 'x2', ex: 'b', planned: 2, logged: 2 }
			]),
			free: true
		} as SessionState;
		expect(exerciseProgress(s)).toEqual({ done: 2, total: 2, current: 3, open: true });
		const busy = {
			...state([
				{ id: 'x1', ex: 'a', planned: 2, logged: 2 },
				{ id: 'x2', ex: 'b', planned: 2, logged: 1 }
			]),
			free: true
		} as SessionState;
		expect(exerciseProgress(busy)).toEqual({ done: 1, total: 2, current: 2, open: true });
	});
	it('no session: nothing to show', () => {
		expect(exerciseProgress(null)).toEqual({ done: 0, total: 0, current: 0, open: false });
	});

	it('start, middle of an exercise, end', () => {
		const plan = (l: [number, number, number]) =>
			state([
				{ id: 'b1', ex: 'a', planned: 3, logged: l[0] },
				{ id: 'b2', ex: 'b', planned: 3, logged: l[1] },
				{ id: 'b3', ex: 'c', planned: 3, logged: l[2] }
			]);
		expect(exerciseProgress(plan([0, 0, 0]))).toEqual({
			done: 0,
			total: 3,
			current: 1,
			open: false
		});
		expect(exerciseProgress(plan([2, 0, 0]))).toEqual({
			done: 0,
			total: 3,
			current: 1,
			open: false
		});
		expect(exerciseProgress(plan([3, 1, 0]))).toEqual({
			done: 1,
			total: 3,
			current: 2,
			open: false
		});
		expect(exerciseProgress(plan([3, 3, 3]))).toEqual({
			done: 3,
			total: 3,
			current: 3,
			open: false
		});
	});

	it('a skipped exercise counts as finished; a put-back one is counted at its new place', () => {
		const s = state([
			{ id: 'b1', ex: 'a', planned: 3, logged: 0, skipped: true },
			{ id: 'b2', ex: 'b', planned: 3, logged: 0 },
			{ id: 'b3', ex: 'c', planned: 3, logged: 0, skipped: true },
			{ id: 'b3+1', ex: 'c', planned: 3, logged: 0 }
		]);
		// b3 has a copy, so only b1 (skipped), b2 and b3+1 are shown
		expect(exerciseProgress(s)).toEqual({ done: 1, total: 3, current: 2, open: false });
	});

	it('a bonus set right after an exercise belongs to that exercise', () => {
		const s = state([
			{ id: 'b1', ex: 'a', planned: 3, logged: 3 },
			{ id: 'b1+1', ex: 'a', planned: 1, logged: 0 },
			{ id: 'b2', ex: 'b', planned: 3, logged: 0 }
		]);
		expect(exerciseProgress(s)).toEqual({ done: 0, total: 2, current: 1, open: false });
	});
});

describe('exerciseProgress from the controller state', () => {
	let n = 0;
	let t = 5_000_000;
	let journal: Journal;
	const controllers: SessionController[] = [];

	beforeEach(async () => {
		t = 5_000_000;
		const db = new HelioDB(`hdr-${n++}`);
		await db.open();
		journal = createJournal(db, { now: () => t });
	});
	afterEach(() => {
		for (const c of controllers.splice(0)) c.detach();
	});

	async function mk() {
		const c = createSessionController({
			journal,
			now: () => t,
			tickMs: 1_000_000,
			device: {
				sounds: { enabled: false, play: () => {} },
				haptics: { enabled: false, pulse: () => {} }
			} as never
		});
		controllers.push(c);
		await c.attach();
		await c.startSession(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: true }));
		return c;
	}

	it('follows validations, bonus sets and skips', async () => {
		const c = await mk();
		expect(exerciseProgress(c.session)).toEqual({ done: 0, total: 3, current: 1, open: false });
		for (let i = 0; i < 3; i++) {
			await c.validate();
			await c.skipRest();
		}
		expect(exerciseProgress(c.session)).toEqual({ done: 1, total: 3, current: 2, open: false });
		await c.addBonusSet();
		expect(exerciseProgress(c.session).total).toBe(3);
		// goToBlock puts the bonus set and the squat back after the row: the bonus push-up set is
		// no longer next to its exercise, so it is a stop of its own
		await c.goToBlock('b3');
		expect(c.current?.block.blockId).toBe('b3');
		expect(exerciseProgress(c.session)).toEqual({ done: 1, total: 4, current: 2, open: false });
	});
});

describe('micAlert (dark cockpit)', () => {
	const base = { voiceEnabled: true, mic: 'granted', indicator: 'listening' } as const;

	it('hidden while everything is normal or the voice is off by choice', () => {
		expect(micAlert(base)).toBe(false);
		expect(micAlert({ ...base, indicator: 'heard' })).toBe(false);
		expect(micAlert({ ...base, indicator: 'keyword' })).toBe(false);
		expect(micAlert({ ...base, voiceEnabled: false, indicator: 'off' })).toBe(false);
		expect(micAlert({ ...base, mic: 'later', indicator: 'off' })).toBe(false);
		expect(micAlert({ ...base, mic: 'unknown', indicator: 'off' })).toBe(false);
	});

	it('shown when the voice is wanted and the mic is refused, cut or in error', () => {
		expect(micAlert({ ...base, mic: 'denied', indicator: 'off' })).toBe(true);
		expect(micAlert({ ...base, indicator: 'off' })).toBe(true);
		expect(micAlert({ ...base, indicator: 'unavailable' })).toBe(true);
		expect(micAlert({ ...base, voiceEnabled: false, mic: 'denied' })).toBe(false);
	});
});

describe('micShown', () => {
	const base = {
		voiceEnabled: true,
		mic: 'granted' as const,
		indicator: 'listening' as const,
		posed: false
	};

	it('shows the listening mic on the hand screens only', () => {
		expect(micShown(base)).toBe(true);
		expect(micShown({ ...base, indicator: 'heard' })).toBe(true);
		expect(micShown({ ...base, posed: true })).toBe(false);
	});

	it('shows nothing when the mic does not listen', () => {
		expect(micShown({ ...base, indicator: 'off' })).toBe(false);
		expect(micShown({ ...base, mic: 'later' })).toBe(false);
		expect(micShown({ ...base, voiceEnabled: false })).toBe(false);
	});
});

describe('headerState', () => {
	it('names the state of each session phase', () => {
		expect(['pick', 'set', 'rest', 'hold_ready', 'hold', 'idle'].map(headerState)).toEqual([
			'pick',
			'set',
			'rest',
			'hold',
			'hold',
			undefined
		]);
	});
});
