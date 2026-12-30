import { describe, expect, it } from 'vitest';
import type { HelioEvent } from '../../../src/lib/domain';
import { activeMs, groupWorkouts, WORKOUT_WINDOW_MS } from '../../../src/lib/db/views/workouts';
import { currentSession, sessionState } from '../../../src/lib/db/views/session';
import { sessionTallies } from '../../../src/lib/db/views/tally';

const MIN = 60_000;
const T0 = new Date(2026, 11, 14, 18, 0).getTime();
let n = 0;

const ev = (at: number, type: string, payload: object): HelioEvent =>
	({ id: `w${n++}`, at: T0 + at * MIN, v: 1, type, payload }) as HelioEvent;

const block = (blockId: string, exerciseId = 'push-up') => ({
	blockId,
	exerciseId,
	restS: 90,
	supersetWith: null,
	rung: 'reps',
	sets: [{ index: 0, mode: 'bodyweight_reps', load: { kind: 'none' }, plannedReps: 10 }]
});

const start = (at: number, sid: string, blocks: string[] = [], name = 'Séance libre') =>
	ev(at, 'SessionStarted', {
		sessionId: sid,
		readiness: null,
		plan: { sessionId: sid, name, blocks: blocks.map((b) => block(b)), estimatedMin: 0, checks: [] }
	});
const add = (at: number, sid: string, blockId: string) =>
	ev(at, 'BlockAdded', { sessionId: sid, block: block(blockId), afterBlockId: null });
const set = (at: number, sid: string, blockId: string) =>
	ev(at, 'SetLogged', {
		sessionId: sid,
		blockId,
		exerciseId: 'push-up',
		setIndex: 0,
		result: { mode: 'bodyweight_reps', load: { kind: 'none' }, reps: 10, holdS: null },
		channel: 'tap',
		voiceFilled: []
	});
const end = (at: number, sid: string) => ev(at, 'SessionEnded', { sessionId: sid, feeling: null });

const at = (min: number) => T0 + min * MIN;
const free = (sid: string, t: number) => [
	start(t, sid),
	add(t, sid, 'x1o'),
	set(t + 1, sid, 'x1o')
];

describe('groupWorkouts: a session is a 3 h slot', () => {
	it('merges exercises started less than 3 h after the first set', () => {
		const out = groupWorkouts([...free('a', 0), end(5, 'a'), ...free('b', 170)], at(175));
		const tallies = sessionTallies(out);
		expect(tallies).toHaveLength(1);
		expect(tallies[0]).toMatchObject({ sessionId: 'a', sets: 2, status: 'running' });
		expect(currentSession(out)!.blocks.map((b) => b.block.blockId)).toEqual(['x1o', 'b~x1o']);
	});

	it('starts another session 3 h after the first set', () => {
		const late = WORKOUT_WINDOW_MS / MIN + 2;
		const out = groupWorkouts([...free('a', 0), ...free('b', late)], at(late + 2));
		expect(sessionTallies(out).map((t) => [t.sessionId, t.status])).toEqual([
			['a', 'ended'],
			['b', 'running']
		]);
	});

	it('closes a slot left open, dated at its last set', () => {
		const out = groupWorkouts(free('a', 0), at(600));
		expect(currentSession(out)).toBeNull();
		expect(sessionState(out, 'a')!.endedAt).toBe(at(1));
	});

	it('drops a session left without any set once the slot is over', () => {
		const out = groupWorkouts([start(0, 'ghost')], at(600));
		expect(currentSession(out)).toBeNull();
		expect(sessionTallies(out)[0].status).toBe('abandoned');
	});

	it('keeps « Terminer » until something else is done', () => {
		const out = groupWorkouts([...free('a', 0), end(5, 'a')], at(10));
		expect(currentSession(out)).toBeNull();
	});

	it('keeps the planned name when a free exercise comes first', () => {
		const out = groupWorkouts(
			[...free('a', 0), end(2, 'a'), start(10, 'p', ['b0'], 'Haut du corps'), set(11, 'p', 'b0')],
			at(15)
		);
		const s = currentSession(out)!;
		expect(s.plan.name).toBe('Haut du corps');
		expect(s.free).toBe(false);
		expect(s.sets.map((x) => x.blockId)).toEqual(['x1o', 'p~b0']);
	});

	it('keeps the planned exercises to do when a free one came first', () => {
		const out = groupWorkouts(
			[...free('a', 0), start(10, 'p', ['b0', 'b1'], 'Haut du corps')],
			at(12)
		);
		const s = currentSession(out)!;
		expect(s.position?.blockId).toBe('p~b0');
		expect(s.blocks.filter((b) => b.skipped).map((b) => b.block.blockId)).not.toContain('p~b1');
	});

	it('starts a planned session cleanly after an empty free one', () => {
		const out = groupWorkouts([start(0, 'a'), start(10, 'p', ['b0'], 'Haut du corps')], at(12));
		expect(currentSession(out)!.position?.blockId).toBe('b0');
	});

	it('sets the planned leftovers aside at a later start, also behind a free head', () => {
		const out = groupWorkouts(
			[
				...free('a', 0),
				start(10, 'p', ['b0'], 'Haut du corps'),
				start(20, 'c'),
				add(20, 'c', 'x1o')
			],
			at(21)
		);
		expect(currentSession(out)!.position!.blockId).toBe('c~x1o');
	});

	it('leaves aside what was not done before a new start', () => {
		const out = groupWorkouts(
			[
				start(0, 'p', ['b0', 'b1'], 'Haut du corps'),
				set(1, 'p', 'b0'),
				end(2, 'p'),
				start(10, 'a'),
				add(10, 'a', 'x1o')
			],
			at(11)
		);
		expect(currentSession(out)!.position!.blockId).toBe('a~x1o');
	});

	it('accepts events written after the merge, under the first id', () => {
		const out = groupWorkouts(
			[...free('a', 0), ...free('b', 10), set(20, 'a', 'b~x1o'), end(21, 'a')],
			at(25)
		);
		expect(sessionState(out, 'a')!.blocks[1].sets).toHaveLength(2);
		expect(currentSession(out)).toBeNull();
	});

	it('is stable when applied twice', () => {
		const once = groupWorkouts([...free('a', 0), ...free('b', 10)], at(15));
		expect(groupWorkouts(once, at(15))).toEqual(once);
	});
});

describe('activeMs', () => {
	it('counts each gap for 10 minutes at most', () => {
		expect(activeMs([at(0), at(2), at(122), at(124)])).toBe(14 * MIN);
	});
});
