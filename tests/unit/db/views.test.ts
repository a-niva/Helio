import { describe, expect, it } from 'vitest';
import {
	coachOverrides,
	currentEquipment,
	currentProfile,
	currentSession,
	currentSettings,
	effectiveSets,
	lastPerformance,
	sessionState
} from '$lib/db';
import { DEFAULT_SETTINGS, type NewEvent } from '$lib/domain';
import { block, makeLog, result, sampleNewEvents } from './fixtures';

const logged = (blockId: string, exerciseId: string, setIndex: number, reps: number): NewEvent => ({
	type: 'SetLogged',
	payload: {
		sessionId: 's1',
		blockId,
		exerciseId,
		setIndex,
		result: result(reps),
		channel: 'voice_counted',
		voiceFilled: []
	}
});

// ids are e0, e1, ... by position
const fixture = () =>
	makeLog([
		/* e0 */ {
			type: 'SessionStarted',
			payload: {
				sessionId: 's1',
				readiness: null,
				plan: {
					sessionId: 's1',
					name: 'Corps entier A',
					blocks: [block('b1', 'squat'), block('b2', 'press')],
					estimatedMin: 30,
					checks: []
				}
			}
		},
		/* e1 */ logged('b1', 'squat', 0, 10),
		/* e2 */ logged('b1', 'squat', 1, 9),
		/* e3 */ {
			type: 'SetCorrected',
			payload: { setEventId: 'e1', patch: { reps: 11 }, channel: 'tap' }
		},
		/* e4 */ { type: 'SetUndone', payload: { setEventId: 'e2', channel: 'tap' } },
		/* e5 */ logged('b1', 'squat', 1, 8),
		/* e6 */ {
			type: 'RestEnded',
			payload: {
				sessionId: 's1',
				afterSetEventId: 'e5',
				plannedS: 90,
				actualS: 100,
				skipped: false
			}
		},
		/* e7 */ {
			type: 'ExerciseSwapped',
			payload: { sessionId: 's1', blockId: 'b2', fromId: 'press', toId: 'pushup', reason: 'pain' }
		},
		/* e8 */ logged('b2', 'pushup', 0, 12)
	]);

describe('effectiveSets', () => {
	it('applies corrections and removes undone sets', () => {
		const sets = effectiveSets(fixture());
		expect(sets.map((s) => [s.eventId, s.result.reps, s.corrected, s.channel])).toEqual([
			['e1', 11, true, 'voice_counted'],
			['e5', 8, false, 'voice_counted'],
			['e8', 12, false, 'voice_counted']
		]);
	});
	it('ignores corrections of unknown or undone sets', () => {
		const log = makeLog([
			logged('b1', 'squat', 0, 5),
			{ type: 'SetUndone', payload: { setEventId: 'e0', channel: 'tap' } },
			{ type: 'SetCorrected', payload: { setEventId: 'e0', patch: { reps: 7 }, channel: 'tap' } }
		]);
		expect(effectiveSets(log)).toEqual([]);
	});
});

describe('sessionState', () => {
	it('replays the fixture exactly', () => {
		const st = sessionState(fixture(), 's1')!;
		expect(st.status).toBe('running');
		expect(st.startedAt).toBe(1000);
		expect(st.endedAt).toBeNull();
		expect(st.plan.blocks.map((b) => [b.blockId, b.exerciseId])).toEqual([
			['b1', 'squat'],
			['b2', 'pushup']
		]);
		expect(st.blocks[1].swappedFrom).toBe('press');
		expect(st.blocks.map((b) => b.sets.map((s) => s.eventId))).toEqual([['e1', 'e5'], ['e8']]);
		expect(st.position).toEqual({ blockId: 'b2', blockIndex: 1, setIndex: 1 });
		expect(st.lastRest).toMatchObject({ afterSetEventId: 'e5', plannedS: 90, actualS: 100 });
	});

	it('handles skip, added block, end, abandon', () => {
		const log = makeLog([
			...fixture().map((e) => ({ type: e.type, payload: e.payload }) as NewEvent),
			{ type: 'ExerciseSkipped', payload: { sessionId: 's1', blockId: 'b2', reason: 'not_today' } },
			{
				type: 'BlockAdded',
				payload: { sessionId: 's1', block: block('b3', 'row', 1), afterBlockId: 'b1' }
			}
		]);
		let st = sessionState(log, 's1')!;
		expect(st.plan.blocks.map((b) => b.blockId)).toEqual(['b1', 'b3', 'b2']);
		expect(st.blocks[2].skipped).toBe(true);
		expect(st.position).toEqual({ blockId: 'b3', blockIndex: 1, setIndex: 0 });

		const ended = makeLog([
			...log.map((e) => ({ type: e.type, payload: e.payload }) as NewEvent),
			{ type: 'SessionEnded', payload: { sessionId: 's1', feeling: 'hard' } }
		]);
		st = sessionState(ended, 's1')!;
		expect(st.status).toBe('ended');
		expect(st.endedAt).toBe(1000 + 11 * 1000);
		expect(currentSession(ended)).toBeNull();

		const ab = makeLog([
			...fixture().map((e) => ({ type: e.type, payload: e.payload }) as NewEvent),
			{ type: 'SessionAbandoned', payload: { sessionId: 's1' } }
		]);
		expect(sessionState(ab, 's1')!.status).toBe('abandoned');
	});

	it('returns null for an unknown session', () => {
		expect(sessionState(fixture(), 'zzz')).toBeNull();
	});
});

describe('currentSession', () => {
	it('finds the running session', () => {
		expect(currentSession(fixture())?.sessionId).toBe('s1');
		expect(currentSession([])).toBeNull();
	});
});

describe('lastPerformance', () => {
	it('returns sets of the last ended session containing the exercise', () => {
		const start = (id: string, ex: string): NewEvent => ({
			type: 'SessionStarted',
			payload: {
				sessionId: id,
				readiness: null,
				plan: { sessionId: id, name: id, blocks: [block('b', ex)], estimatedMin: 1, checks: [] }
			}
		});
		const set = (id: string, ex: string, reps: number): NewEvent => ({
			type: 'SetLogged',
			payload: {
				sessionId: id,
				blockId: 'b',
				exerciseId: ex,
				setIndex: 0,
				result: result(reps),
				channel: 'tap',
				voiceFilled: []
			}
		});
		const end = (id: string): NewEvent => ({
			type: 'SessionEnded',
			payload: { sessionId: id, feeling: null }
		});
		const log = makeLog([
			start('a', 'squat'),
			set('a', 'squat', 10),
			end('a'),
			start('b', 'squat'),
			set('b', 'squat', 12),
			end('b'),
			start('c', 'row'),
			set('c', 'row', 8),
			end('c'),
			start('d', 'squat'),
			set('d', 'squat', 99) // running, not ended
		]);
		const p = lastPerformance(log, 'squat')!;
		expect(p.sessionId).toBe('b');
		expect(p.sets.map((s) => s.result.reps)).toEqual([12]);
		expect(lastPerformance(log, 'none')).toBeNull();
	});
});

describe('profile, equipment, overrides', () => {
	const log = makeLog([
		...sampleNewEvents().slice(0, 2),
		{ type: 'CoachOverride', payload: { exerciseId: 'a', locked: true } },
		{ type: 'CoachOverride', payload: { exerciseId: 'b', locked: true } },
		{ type: 'CoachOverride', payload: { exerciseId: 'a', locked: false } },
		{
			type: 'EquipmentChanged',
			payload: { equipment: { items: [{ kind: 'pullup_bar' }] } }
		}
	]);
	it('returns latest values', () => {
		expect(currentProfile(log)?.goal).toBe('hypertrophy');
		expect(currentEquipment(log)).toEqual({ items: [{ kind: 'pullup_bar' }] });
		expect(currentProfile([])).toBeNull();
		expect(currentEquipment([])).toBeNull();
	});
	it('computes locked exercises', () => {
		expect([...coachOverrides(log)]).toEqual(['b']);
	});
});

describe('currentSettings', () => {
	it('returns defaults for an empty journal without sharing state', () => {
		const s = currentSettings([]);
		expect(s).toEqual(DEFAULT_SETTINGS);
		expect(s).not.toBe(DEFAULT_SETTINGS);
	});
	it('applies nested dotted paths in order', () => {
		const set = (key: string, value: unknown): NewEvent => ({
			type: 'SettingChanged',
			payload: { key, value }
		});
		const s = currentSettings(
			makeLog([
				set('voice.engine', 'webspeech'),
				set('session.fixedRestS', 60),
				set('session.fixedRestS', 120),
				set('engagement.reminderHour', 8),
				set('nope.deep.key', 1),
				set('voice.__proto__.x', 1),
				set('voice.unknown', 1)
			])
		);
		expect(s.voice.engine).toBe('webspeech');
		expect(s.voice.enabled).toBe(true);
		expect(s.session.fixedRestS).toBe(120);
		expect(s.engagement.reminderHour).toBe(8);
		expect(s).not.toHaveProperty('nope');
		expect(s.voice).not.toHaveProperty('unknown');
		expect(DEFAULT_SETTINGS.voice.engine).toBe('vosk');
	});
});
