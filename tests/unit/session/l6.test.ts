import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type Journal } from '$lib/db';
import type { SetResultExt } from '$lib/domain/ext-l6';
import { buildDemoPlan } from '$lib/session/demo-plan';
import {
	AWAY_PROMPT_MS,
	createSessionController,
	SIDE_SWITCH_MS,
	TRANSITION_REST_BONUS_S,
	type SessionController
} from '$lib/session/controller.svelte';
import {
	equipmentToTake,
	findRecords,
	lastTimeLine,
	planGroups,
	railGroups,
	showVolume,
	tempoCue
} from '$lib/session/view';
import { exerciseById } from '$lib/catalog';
import { STR } from '$lib/ui/strings.fr';

let n = 0;
let t = 5_000_000;
let journal: Journal;
const controllers: SessionController[] = [];
const played: string[] = [];
const pulsed: string[] = [];
const device = () => ({
	sounds: { enabled: true, play: (id: string) => void played.push(id) },
	haptics: { enabled: true, pulse: (p: string) => void pulsed.push(p) }
});

async function mk(opts: { compact?: boolean; transition?: () => void } = {}) {
	const transition = opts.transition
		? async (fn: () => void | Promise<void>) => {
				opts.transition?.();
				await fn();
			}
		: undefined;
	const c = createSessionController({
		journal,
		now: () => t,
		tickMs: 1_000_000,
		device: device() as never,
		transition
	});
	controllers.push(c);
	await c.attach();
	await c.startSession(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: opts.compact }));
	return c;
}

const advance = (ms: number) => {
	t += ms;
};

/** Plays pushups (3 sets) and reaches the squat. */
async function toSquat(c: SessionController) {
	for (let i = 0; i < 3; i++) {
		await c.validate();
		await c.skipRest();
	}
}
async function toRow(c: SessionController) {
	await toSquat(c);
	for (let i = 0; i < 3; i++) {
		await c.validate();
		await c.skipRest();
	}
}

beforeEach(async () => {
	t = 5_000_000;
	played.length = 0;
	pulsed.length = 0;
	const database = new HelioDB(`l6-${n++}`);
	await database.open();
	journal = createJournal(database, { now: () => t });
});
afterEach(() => {
	for (const c of controllers.splice(0)) c.detach();
	vi.useRealTimers();
});

describe('sounds and haptics', () => {
	it('plays set_done on validation and cancel on undo', async () => {
		const c = await mk();
		await c.validate();
		expect(played).toEqual(['set_done']);
		await c.undo();
		expect(played).toEqual(['set_done', 'cancel']);
		expect(pulsed).toEqual(['validate', 'cancel']);
	});

	it('zero of the rest: rest_end sound, rest_end haptic, veil signal, no phase change', async () => {
		const c = await mk();
		await c.validate();
		played.length = 0;
		advance(76_000);
		c.tick();
		expect(c.phase).toBe('rest');
		expect(played).toContain('rest_end');
		expect(pulsed).toContain('rest_end');
		expect(c.restEndSignal).toBe(1);
	});

	it('rest_tick at 10 s left only with the full verbosity, unless « Dix secondes » is spoken', async () => {
		const spoken = await mk();
		await spoken.validate();
		advance(65_000);
		spoken.tick();
		expect(played).not.toContain('rest_tick');
		const c = await mkQuiet({ key: 'voice.cue.restCountdown', value: false });
		await c.validate();
		advance(65_000);
		c.tick();
		expect(played).toContain('rest_tick');
		const quiet = await mkQuiet();
		await quiet.validate();
		advance(65_000);
		quiet.tick();
		expect(played).not.toContain('rest_tick');
	});

	async function mkQuiet(
		setting: { key: string; value: unknown } = { key: 'voice.nextSetAnnouncement', value: 'none' }
	) {
		played.length = 0;
		const database = new HelioDB(`l6-q-${n++}`);
		await database.open();
		journal = createJournal(database, { now: () => t });
		const c = await mk();
		await journal.append({
			type: 'SettingChanged',
			payload: setting
		});
		await c.attach();
		return c;
	}
});

describe('pause (N-05)', () => {
	it('freezes the session clock and the rest, then resumes where it was', async () => {
		const c = await mk();
		await c.validate();
		advance(5_000);
		c.tick();
		const elapsed = c.elapsedMs;
		const rest = c.restRemainingS;
		c.pause();
		expect(c.paused).toBe(true);
		advance(60_000);
		c.tick();
		expect(c.elapsedMs).toBe(elapsed);
		expect(c.restRemainingS).toBe(rest);
		c.resume();
		expect(c.restRemainingS).toBe(rest);
		expect(c.elapsedMs).toBe(elapsed);
		advance(2_000);
		c.tick();
		expect(c.elapsedMs).toBe(elapsed + 2_000);
	});

	it('does not end the rest while paused', async () => {
		const c = await mk();
		await c.validate();
		c.pause();
		advance(200_000);
		c.tick();
		expect(c.phase).toBe('rest');
	});

	it('abandon from the pause leaves it, and undo keeps the session where it was', async () => {
		const c = await mk();
		c.pause();
		await c.abandon();
		expect(c.paused).toBe(false);
		expect(c.notice?.message).toBe(STR['L-17'].text);
		await c.undoNotice();
		expect(c.phase).toBe('set');
		expect(c.current?.setIndex).toBe(0);
	});
});

describe('long absence (L-18)', () => {
	it('asks after a reload more than 30 min after the last event, and resumes exactly', async () => {
		const c = await mk();
		await c.validate();
		c.detach();
		advance(AWAY_PROMPT_MS + 60_000);
		const c2 = createSessionController({ journal, now: () => t, tickMs: 1_000_000 });
		controllers.push(c2);
		await c2.attach();
		expect(c2.resumePrompt).toBe(true);
		expect(c2.phase).toBe('rest');
		c2.resumeFromAway();
		expect(c2.resumePrompt).toBe(false);
		expect(c2.phase).toBe('rest');
		expect(c2.restRemainingS).toBe(75);
	});

	it('also when the page stays hidden', async () => {
		const c = await mk();
		await c.validate();
		c.noteHidden();
		advance(AWAY_PROMPT_MS + 1000);
		c.noteVisible();
		expect(c.resumePrompt).toBe(true);
		c.finishFromAway();
		expect(c.phase).toBe('summary');
	});

	it('no prompt for a short absence', async () => {
		const c = await mk();
		c.noteHidden();
		advance(60_000);
		c.noteVisible();
		expect(c.resumePrompt).toBe(false);
	});
});

describe('unilateral set (P-08)', () => {
	it('logs one set with two values, no rest between the sides', async () => {
		const c = await mk({ compact: true });
		await toRow(c);
		expect(c.current?.exercise?.unilateral).toBe(true);
		await c.validate({ reps: 12 });
		expect(c.sideSwitching).toBe(true);
		expect(c.phase).toBe('set');
		expect(c.setsDone).toHaveLength(6);
		advance(SIDE_SWITCH_MS);
		c.tick();
		expect(c.sideSwitching).toBe(false);
		expect(c.side).toBe('right');
		expect(c.leftDone?.reps).toBe(12);
		await c.validate({ reps: 10 });
		expect(c.setsDone).toHaveLength(7);
		const r = c.lastSet?.result as SetResultExt;
		expect(r.sides).toEqual({
			left: { reps: 12, holdS: null },
			right: { reps: 10, holdS: null }
		});
		expect(r.reps).toBe(10);
		expect(r.side).toBe('both');
		expect(c.phase).toBe('rest');
		expect(c.notice?.message).toBe('Série enregistrée');
	});

	it('skipSideSwitch goes to the right side at once, and a new set starts on the left', async () => {
		const c = await mk({ compact: true });
		await toRow(c);
		await c.validate();
		c.skipSideSwitch();
		expect(c.side).toBe('right');
		await c.validate();
		await c.skipRest();
		expect(c.side).toBe('left');
		expect(c.sideSwitching).toBe(false);
	});

	it('refuses to validate during the change of side', async () => {
		const c = await mk({ compact: true });
		await toRow(c);
		await c.validate();
		expect(await c.validate()).toBe(false);
	});
});

describe('transition between exercises (N-02)', () => {
	it('adds 30 s to the rest after the last set of an exercise', async () => {
		const c = await mk({ compact: true });
		await c.validate();
		expect(c.inTransition).toBe(false);
		await c.skipRest();
		await c.validate();
		await c.skipRest();
		const base = (await journal.allEvents()).length;
		await c.validate();
		expect(base).toBeGreaterThan(0);
		expect(c.inTransition).toBe(true);
		expect(c.restTotalS).toBe(exerciseById('push-up')!.defaultRestS + TRANSITION_REST_BONUS_S);
	});
});

describe('reserve during rest (E06-02)', () => {
	it('stores the chosen reserve on the set just done, then clears it', async () => {
		const c = await mk({ compact: true });
		await toSquat(c);
		await c.validate();
		expect(c.lastSet?.result.rir).toBeNull();
		await c.setLastRir(2);
		expect(c.lastSet?.result.rir).toBe(2);
		await c.setLastRir(null);
		expect(c.lastSet?.result.rir).toBeNull();
	});
});

describe('bilan (E09-01)', () => {
	it('ends the session after the undo window, unless cancelled', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const c = await mk({ compact: true });
		await c.validate();
		await c.skipRest();
		c.requestSummary();
		await c.finishWithFeeling('ok');
		expect(c.finishPending).toBe(true);
		expect(c.notice?.kind).toBe('finish');
		await c.undoNotice();
		expect(c.finishPending).toBe(false);
		await vi.advanceTimersByTimeAsync(6000);
		expect(c.phase).toBe('summary');
		await c.finishWithFeeling('hard');
		await vi.advanceTimersByTimeAsync(5000);
		await vi.waitFor(() => expect(c.phase).toBe('idle'));
		expect((await journal.allEvents()).at(-1)).toMatchObject({
			type: 'SessionEnded',
			payload: { feeling: 'hard' }
		});
		expect(c.justFinished).toBe(true);
	});
});

describe('plan edits (N-06)', () => {
	it('adds a bonus set after the current exercise', async () => {
		const c = await mk({ compact: true });
		await c.addBonusSet();
		expect(c.session?.blocks.map((b) => b.block.blockId)).toEqual(['b1', 'b1+1', 'b2', 'b3']);
		expect(railGroups(c.session!).map((g) => g.length)).toEqual([3, 1, 3, 3]);
	});

	it('goToBlock moves the exercises ahead after the target', async () => {
		const c = await mk({ compact: true });
		await c.goToBlock('b3');
		expect(c.current?.block.blockId).toBe('b3');
		const g = planGroups(c.session!, c.equipment);
		expect(g.current.map((r) => r.name)).toEqual(['Rowing un bras haltère']);
		expect(g.todo.map((r) => r.name)).toEqual(['Pompes', 'Squat gobelet']);
		expect(g.skipped).toEqual([]);
	});
});

describe('plan edits, unique ids', () => {
	it('goToBlock after a bonus set keeps block ids unique', async () => {
		const c = await mk({ compact: true });
		await c.addBonusSet();
		await c.goToBlock('b3');
		const ids = c.session!.blocks.map((b) => b.block.blockId);
		expect(new Set(ids).size).toBe(ids.length);
		expect(c.current?.block.blockId).toBe('b3');
	});
});

describe('phase transitions (P13)', () => {
	it('every phase change goes through the transition wrapper', async () => {
		const spy = vi.fn();
		const c = await mk({ transition: spy });
		spy.mockClear();
		await c.validate();
		await c.skipRest();
		expect(spy).toHaveBeenCalledTimes(2);
	});
});

describe('view helpers', () => {
	it('rail: one status per set, current on the next set', async () => {
		const c = await mk({ compact: true });
		await c.validate();
		const flat = railGroups(c.session!).flat();
		expect(flat).toHaveLength(9);
		expect(flat[0]).toBe('done');
		expect(flat[1]).toBe('current');
		expect(flat.filter((s) => s === 'todo')).toHaveLength(7);
	});

	it('tempo cue follows L-21', () => {
		expect(tempoCue({ eccentricS: 3, pauseS: 1 })).toBe(
			'Descente en 3\u00a0s · Pause 1\u00a0s en bas'
		);
		expect(tempoCue({ eccentricS: 0, pauseS: 0 })).toBeNull();
	});

	it('equipment to take', () => {
		expect(equipmentToTake(exerciseById('one-arm-dumbbell-row'))).toContain('1 haltère');
		expect(equipmentToTake(exerciseById('push-up'))).toBe('rien');
	});

	it('last time line, null without history', () => {
		expect(lastTimeLine(null, 0, EXAMPLE_EQUIPMENT)).toBeNull();
	});

	it('volume shown only if more than half of the exercises are loaded', async () => {
		const c = await mk({ compact: true });
		await toSquat(c);
		await c.validate();
		expect(showVolume(c.setsDone)).toBe(false);
		await c.skipRest();
		for (let i = 0; i < 2; i++) {
			await c.validate();
			await c.skipRest();
		}
		await c.validate();
		c.skipSideSwitch();
		await c.validate();
		expect(showVolume(c.setsDone)).toBe(true);
	});

	it('no record without history, a record when beating it', async () => {
		const first = await mk({ compact: true });
		await first.validate({ reps: 12 });
		expect(findRecords(first.events, first.session!, EXAMPLE_EQUIPMENT)).toEqual([]);
		await first.finish();
		t += 4 * 60 * 60_000;
		const second = await mk({ compact: true });
		await second.validate({ reps: 14 });
		const rec = findRecords(second.events, second.session!, EXAMPLE_EQUIPMENT);
		expect(rec).toHaveLength(1);
		expect(rec[0].name).toBe('Pompes');
		expect(rec[0].text).toBe('14\u00a0reps');
	});
});
