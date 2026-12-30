import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type Journal } from '$lib/db';
import { buildDemoPlan } from '$lib/session/demo-plan';
import { createDraftStore } from '$lib/session/draft-store';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';

let n = 0;
let t = 1_000_000;
let database: HelioDB;
let journal: Journal;
const controllers: SessionController[] = [];

const advance = (ms: number) => {
	t += ms;
};

async function mk(
	opts: {
		device?: Parameters<typeof createSessionController>[0] extends infer O
			? O extends { device?: infer D }
				? D
				: never
			: never;
	} = {}
) {
	const c = createSessionController({ journal, now: () => t, tickMs: 1_000_000, ...opts });
	controllers.push(c);
	await c.attach();
	return c;
}

async function started(): Promise<SessionController> {
	const c = await mk();
	await c.startSession(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t));
	return c;
}

const types = async () => (await journal.allEvents()).map((e) => e.type);

beforeEach(async () => {
	t = 1_000_000;
	database = new HelioDB(`session-${n++}`);
	await database.open();
	journal = createJournal(database, { now: () => t });
});

afterEach(() => {
	for (const c of controllers.splice(0)) c.detach();
	vi.useRealTimers();
});

describe('demo plan', () => {
	it('is deterministic and feasible', () => {
		const a = buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, 5);
		expect(a).toEqual(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, 5));
		expect(a.blocks.map((b) => [b.exerciseId, b.sets.length])).toEqual([
			['push-up', 4],
			['goblet-squat', 3],
			['one-arm-dumbbell-row', 3],
			['plank', 3]
		]);
		expect(a.blocks[1].sets[0].load).toEqual({ kind: 'implement', kg: 20, count: 1 });
		expect(a.blocks[3].sets[0].holdS).toBe(45);
		expect(a.blocks.every((b) => b.sets.every((s) => s.source === 'last_time'))).toBe(true);
	});
});

describe('session start', () => {
	it('is idle without session, then sets up the first set', async () => {
		const c = await mk();
		expect(c.phase).toBe('idle');
		await c.startDemo();
		expect(c.phase).toBe('set');
		expect(c.current).toMatchObject({ name: 'Pompes', setIndex: 0, setCount: 4 });
		expect(c.draft.reps).toBe(12);
		expect(await types()).toEqual(['SessionStarted']);
	});
});

describe('validate', () => {
	it('logs the planned values without arguments, then rests', async () => {
		const c = await started();
		expect(await c.validate()).toBe(true);
		const [, logged] = await journal.allEvents();
		expect(logged).toMatchObject({
			type: 'SetLogged',
			payload: {
				blockId: 'b1',
				setIndex: 0,
				channel: 'tap',
				result: { reps: 12, mode: 'bodyweight_reps' }
			}
		});
		expect(c.phase).toBe('rest');
		expect(c.restTotalS).toBe(75);
		expect(c.restRemainingS).toBe(75);
		expect(c.current?.setIndex).toBe(1);
		expect(c.notice?.kind).toBe('set');
	});

	it('uses stepper values and explicit values with their channel', async () => {
		const c = await started();
		c.setDraft({ reps: 14, rir: 2 });
		await c.validate();
		await c.skipRest();
		await c.validate({ reps: 9 }, 'voice_counted', [5, 6]);
		const sets = (await journal.allEvents()).filter((e) => e.type === 'SetLogged');
		expect(sets[0]).toMatchObject({ payload: { result: { reps: 14, rir: 2 } } });
		expect(sets[1]).toMatchObject({
			payload: { channel: 'voice_counted', voiceFilled: [5, 6], result: { reps: 9 } }
		});
	});

	it('refuses while resting', async () => {
		const c = await started();
		await c.validate();
		expect(await c.validate()).toBe(false);
	});
});

describe('SetCadence (L9)', () => {
	const offsets = Array.from({ length: 12 }, (_, i) => i * 2000);

	it('is written once with the voice-counted set, linked to its id, and exposed', async () => {
		const c = await started();
		await c.validate({ reps: 12 }, 'voice_counted', [], { repOffsetsMs: offsets, filled: [] });
		const all = await journal.allEvents();
		const logged = all.find((e) => e.type === 'SetLogged')!;
		const cad = all.filter((e) => (e.type as string) === 'SetCadence');
		expect(cad).toHaveLength(1);
		expect(cad[0].payload).toEqual({
			setEventId: logged.id,
			repOffsetsMs: offsets,
			filled: []
		});
		expect(c.lastCadence?.setEventId).toBe(logged.id);
	});
	it('is never written for a tap-logged or announced set, nor when the reps differ', async () => {
		const c = await started();
		await c.validate({ reps: 12 }, 'tap', [], { repOffsetsMs: offsets, filled: [] });
		await c.skipRest();
		await c.validate({ reps: 12 }, 'voice_announced', [], null);
		await c.skipRest();
		await c.validate({ reps: 10 }, 'voice_counted', [], { repOffsetsMs: offsets, filled: [] });
		expect(await types()).not.toContain('SetCadence');
		expect(c.lastCadence).toBeNull();
	});
});

describe('undo', () => {
	it('undoes within 5 s and comes back on the set with its values', async () => {
		const c = await started();
		c.setDraft({ reps: 13 });
		await c.validate();
		advance(5000);
		expect(await c.undo()).toBe(true);
		expect(c.phase).toBe('set');
		expect(c.current?.setIndex).toBe(0);
		expect(c.draft.reps).toBe(13);
		expect(c.setsDone).toHaveLength(0);
		expect(c.notice).toBeNull();
		expect(await types()).toEqual(['SessionStarted', 'SetLogged', 'SetUndone']);
	});

	it('refuses after 5 s', async () => {
		const c = await started();
		await c.validate();
		advance(5001);
		c.tick();
		expect(c.canUndo).toBe(false);
		expect(await c.undo()).toBe(false);
		expect(c.setsDone).toHaveLength(1);
	});

	it('does not leave a phantom rest when a skipped rest preceded the undone set', async () => {
		const c = await started();
		await c.validate();
		await c.skipRest();
		await c.validate();
		await c.undo();
		expect(c.phase).toBe('set');
		expect(c.current?.setIndex).toBe(1);
	});
});

describe('correct', () => {
	it('patches the last set during its rest, past 10 s too', async () => {
		const c = await started();
		await c.validate();
		advance(9000);
		expect(await c.correct({ reps: 11 }, 'voice_announced')).toBe(true);
		expect(c.setsDone[0].result.reps).toBe(11);
		expect(c.setsDone[0].corrected).toBe(true);
		advance(1001);
		expect(await c.correct({ reps: 10 })).toBe(true);
		expect(c.setsDone[0].result.reps).toBe(10);
	});

	it('keeps accepting a correction for as long as the rest of that set is open', async () => {
		const c = await started();
		await c.validate();
		advance(40_000);
		expect(c.phase).toBe('rest');
		expect(await c.correct({ reps: 9 }, 'voice_counted')).toBe(true);
		expect(c.setsDone[0].result.reps).toBe(9);
		// the next set starts: the 10 s rule applies again and the old set is out of reach
		await c.skipRest();
		advance(11_000);
		expect(await c.correct({ reps: 8 }, 'voice_counted')).toBe(false);
		expect(c.setsDone[0].result.reps).toBe(9);
	});
});

describe('rest', () => {
	it('an early start writes RestEnded(skipped: false) with the real time and moves on', async () => {
		const c = await started();
		await c.validate();
		advance(12_000);
		await c.skipRest();
		const ev = (await journal.allEvents()).at(-1);
		expect(ev).toMatchObject({
			type: 'RestEnded',
			payload: { plannedS: 75, actualS: 12, skipped: false }
		});
		expect(c.phase).toBe('set');
	});

	it('has no way to add time to a rest', async () => {
		const c = await started();
		await c.validate();
		expect('extendRest' in c).toBe(false);
		expect(c.restTotalS).toBe(75);
	});

	it('keeps the rest running when the exercise is skipped', async () => {
		const c = await started();
		await c.validate();
		const before = c.restRemainingS;
		advance(5000);
		c.tick();
		expect(await c.skipExercise(null)).toBe(true);
		expect(c.phase).toBe('rest');
		expect(c.current?.name).toBe('Squat gobelet');
		expect(await types()).not.toContain('RestEnded');
		// another exercise comes next: only the target grows, the time already rested counts
		expect(c.restRemainingS).toBeGreaterThanOrEqual(before - 5);
		await c.startFromRest();
		const ev = (await journal.allEvents()).filter((e) => e.type === 'RestEnded').at(-1);
		expect(ev).toMatchObject({ payload: { skipped: false, actualS: 5 } });
	});

	it('keeps what was set up during the rest, and shows it as the next set', async () => {
		const c = await started();
		await c.validate();
		c.setDraft({ reps: 7 });
		expect(c.upcoming?.plannedReps).toBe(7);
		await c.startFromRest();
		expect(c.phase).toBe('set');
		expect(c.draft.reps).toBe(7);
		expect(c.confirmedBlock).toBe(c.current?.block.blockId);
	});

	it('does not start by itself while the next set is being set up', async () => {
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'session.autoAdvance', value: true }
		});
		const c = await mk();
		await c.startDemo();
		await c.validate();
		c.settingUp = true;
		advance(200_000);
		c.tick();
		await new Promise((r) => setTimeout(r, 20));
		expect(c.phase).toBe('rest');
		c.settingUp = false;
		c.tick();
		await vi.waitFor(() => expect(c.phase).toBe('set'));
	});

	it('ends by itself at zero when autoAdvance is on, with a sound', async () => {
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'session.autoAdvance', value: true }
		});
		const play = vi.fn();
		const pulse = vi.fn();
		const c = await mk({
			device: { sounds: { play, enabled: true }, haptics: { pulse, enabled: true } }
		});
		await c.startDemo();
		await c.validate();
		advance(74_000);
		c.tick();
		await vi.waitFor(() => expect(c.restRemainingS).toBe(1));
		expect(c.phase).toBe('rest');
		advance(1000);
		c.tick();
		await vi.waitFor(() => expect(c.phase).toBe('set'));
		const ev = (await journal.allEvents()).at(-1);
		expect(ev).toMatchObject({
			type: 'RestEnded',
			payload: { skipped: false, plannedS: 75, actualS: 75 }
		});
		expect(play).toHaveBeenCalledWith('rest_end');
		expect(pulse).toHaveBeenCalledWith('rest_end');
	});

	it('goes over without advancing by default and signals zero once', async () => {
		const play = vi.fn();
		const pulse = vi.fn();
		const c = await mk({
			device: { sounds: { play, enabled: true }, haptics: { pulse, enabled: true } }
		});
		await c.startDemo();
		await c.validate();
		advance(75_000);
		c.tick();
		expect(c.phase).toBe('rest');
		expect(play).toHaveBeenCalledWith('rest_end');
		expect(c.restEndSignal).toBe(1);
		advance(42_000);
		c.tick();
		advance(1000);
		c.tick();
		expect(c.restRemainingS).toBe(-43);
		expect(play.mock.calls.filter((x) => x[0] === 'rest_end')).toHaveLength(1);
		expect(pulse.mock.calls.filter((x) => x[0] === 'rest_end')).toHaveLength(1);
		expect(c.restEndSignal).toBe(1);
	});

	it('writes the real elapsed time, overtime included, at a start at +3:00', async () => {
		const c = await started();
		await c.validate();
		advance(255_000);
		c.tick();
		expect(c.restRemainingS).toBe(-180);
		await c.startFromRest();
		const ev = (await journal.allEvents()).at(-1);
		expect(ev).toMatchObject({
			type: 'RestEnded',
			payload: { plannedS: 75, actualS: 255, skipped: false }
		});
		expect(c.phase).toBe('set');
	});

	it('does not count the paused time in the rest', async () => {
		const c = await started();
		await c.validate();
		advance(10_000);
		c.tick();
		c.pause();
		advance(60_000);
		c.tick();
		c.resume();
		advance(5000);
		c.tick();
		await c.startFromRest();
		expect((await journal.allEvents()).at(-1)).toMatchObject({
			payload: { actualS: 15, skipped: false }
		});
	});

	it('follows the fixed rest setting', async () => {
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'session.rest', value: 'fixed' }
		});
		const c = await started();
		await c.validate();
		expect(c.restTotalS).toBe(90);
		expect(c.restNote).toBe('fixe');
	});
});

describe('isometric', () => {
	async function toPlank(c: SessionController) {
		await c.skipExercise(null);
		c.dismissNotice();
		await c.skipExercise(null);
		await c.skipExercise(null);
		expect(c.current?.name).toBe('Planche');
	}

	it('go, countdown, chrono, stop logs the measured hold', async () => {
		const c = await started();
		await toPlank(c);
		expect(c.phase).toBe('hold_ready');
		c.startHold();
		expect(c.holdCountingDown).toBe(true);
		expect(c.holdCountdownS).toBe(3);
		advance(1000);
		c.tick();
		expect(c.holdCountdownS).toBe(2);
		advance(2000);
		c.tick();
		expect(c.phase).toBe('hold');
		advance(30_260);
		c.tick();
		expect(c.holdElapsedS).toBeCloseTo(30.26, 1);
		await c.stopHold();
		const logged = (await journal.allEvents()).find((e) => e.type === 'SetLogged');
		expect(logged).toMatchObject({
			payload: { result: { mode: 'isometric', holdS: 30.5, reps: null } }
		});
		expect(c.phase).toBe('rest');
	});

	it('cancel returns to ready without logging', async () => {
		const c = await started();
		await toPlank(c);
		c.startHold();
		c.cancelHold();
		expect(c.phase).toBe('hold_ready');
		expect(c.holdCountingDown).toBe(false);
		expect(c.setsDone).toHaveLength(0);
	});

	it('starts at once when the countdown is 0', async () => {
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'session.holdCountdownS', value: 0 }
		});
		const c = await started();
		await toPlank(c);
		c.startHold();
		expect(c.phase).toBe('hold');
	});
});

describe('skip exercise', () => {
	it('skips the current block, undoable from the notice', async () => {
		const c = await started();
		await c.skipExercise('not_today');
		expect(c.current?.name).toBe('Squat gobelet');
		expect(c.notice?.kind).toBe('skip');
		expect(await c.undoNotice()).toBe(true);
		expect(c.current?.name).toBe('Pompes');
		expect(c.current?.setCount).toBe(4);
		expect(await types()).toEqual(['SessionStarted', 'ExerciseSkipped', 'BlockAdded']);
	});

	it('keeps the sets already done when resuming', async () => {
		const c = await started();
		await c.validate();
		await c.skipRest();
		await c.skipExercise(null);
		await c.undoNotice();
		expect(c.current).toMatchObject({ name: 'Pompes', setCount: 3 });
	});

	it('ends in summary when everything is skipped', async () => {
		const c = await started();
		for (let i = 0; i < 4; i++) await c.skipExercise(null);
		expect(c.phase).toBe('summary');
	});
});

describe('end of session', () => {
	async function playAll(c: SessionController) {
		for (let i = 0; i < 40 && c.phase !== 'summary'; i++) {
			if (c.phase === 'hold_ready') {
				await c.validate({ holdS: 45 });
			} else await c.validate();
			c.skipSideSwitch();
			if (c.phase === 'rest') await c.skipRest();
		}
	}

	it('goes to summary after the last set, without rest, then finish writes SessionEnded', async () => {
		const c = await started();
		await playAll(c);
		expect(c.phase).toBe('summary');
		expect(c.setsDone).toHaveLength(13);
		await c.finish('hard');
		expect(c.phase).toBe('idle');
		expect((await journal.allEvents()).at(-1)).toMatchObject({
			type: 'SessionEnded',
			payload: { feeling: 'hard' }
		});
	});

	it('the last set can still be undone from the summary', async () => {
		const c = await started();
		await playAll(c);
		await c.undo();
		expect(c.phase).toBe('hold_ready');
		expect(c.current?.setIndex).toBe(2);
	});

	it('abandon is written at once', async () => {
		const c = await started();
		await c.abandon();
		expect(c.phase).toBe('idle');
		expect((await journal.allEvents()).at(-1)?.type).toBe('SessionAbandoned');
	});
});

describe('load chosen by the user', () => {
	it('carries to the next sets of the exercise, not to another one', async () => {
		const c = await started();
		while (c.current?.name === 'Pompes') {
			await c.validate();
			await c.startFromRest();
		}
		expect(c.draft.load).toEqual({ kind: 'implement', kg: 20, count: 1 });
		const planned = c.current!.planned.plannedReps!;
		const heavier = { kind: 'implement' as const, kg: 22, count: 1 as const };
		c.setDraft({ load: heavier, reps: planned - 2 });
		await c.validate();
		expect(c.upcoming).toMatchObject({ load: heavier, plannedReps: planned - 2, source: 'user' });
		await c.startFromRest();
		expect(c.draft).toMatchObject({ load: heavier, reps: planned - 2 });
	});
});

describe('resume after reload', () => {
	it('restores the values entered for the set in progress', async () => {
		const stored = new Map<string, string>();
		const draftStore = createDraftStore(() => ({
			getItem: (k) => stored.get(k) ?? null,
			setItem: (k, v) => void stored.set(k, v),
			removeItem: (k) => void stored.delete(k)
		}));
		const open = async () => {
			const c = createSessionController({ journal, now: () => t, tickMs: 1_000_000, draftStore });
			controllers.push(c);
			await c.attach();
			return c;
		};
		const before = await open();
		await before.startDemo();
		before.setDraft({ reps: 15 });
		before.confirmSet();
		before.detach();
		const after = await open();
		expect(after.draft.reps).toBe(15);
		expect(after.confirmedBlock).toBe('b1');
	});

	it('rebuilds a running rest from the journal', async () => {
		const first = await started();
		await first.validate();
		advance(20_000);
		first.detach();
		const second = await mk();
		expect(second.phase).toBe('rest');
		expect(second.restTotalS).toBe(75);
		expect(second.restRemainingS).toBe(55);
		expect(second.current).toMatchObject({ name: 'Pompes', setIndex: 1 });
		expect(second.setsDone).toHaveLength(1);
		expect(second.canUndo).toBe(false);
	});

	it('settles a rest that ended while the page was closed, silently', async () => {
		await journal.append({
			type: 'SettingChanged',
			payload: { key: 'session.autoAdvance', value: true }
		});
		const play = vi.fn();
		const first = await started();
		await first.validate();
		first.detach();
		advance(600_000);
		const second = await mk({ device: { sounds: { play, enabled: true } } });
		expect(second.phase).toBe('set');
		expect(play).not.toHaveBeenCalled();
		expect((await types()).filter((x) => x === 'RestEnded')).toHaveLength(1);
	});

	it('resumes mid-set with the planned values and keeps the undo window', async () => {
		const first = await started();
		await first.validate();
		first.detach();
		advance(2000);
		const second = await mk();
		expect(second.canUndo).toBe(true);
		expect(await second.undo()).toBe(true);
		expect(second.phase).toBe('set');
	});
});

describe('screen wake lock', () => {
	it('asks again for a lost lock and warns only once it stays lost', async () => {
		let held = true;
		const acquire = vi.fn(async () => {});
		const wakeLock = {
			acquire,
			release: vi.fn(async () => {}),
			get held() {
				return held;
			}
		};
		const c = await mk({ device: { wakeLock } });
		await c.startDemo();
		expect(acquire).toHaveBeenCalledTimes(1);
		c.tick();
		expect(c.screenAwake).toBe(true);
		held = false; // the system dropped it
		c.tick();
		expect(acquire).toHaveBeenCalledTimes(2);
		expect(c.screenAwake).toBe(true);
		advance(4000);
		c.tick();
		expect(c.screenAwake).toBe(false);
		advance(1000);
		c.tick();
		expect(acquire).toHaveBeenCalledTimes(3);
		held = true;
		c.tick();
		expect(c.screenAwake).toBe(true);
	});
});
