import { describe, expect, it } from 'vitest';
import { buildPastSession, validatePast, type PastExercise } from '../../../src/lib/past/build';
import { effectiveSets, sessionState } from '../../../src/lib/db/views';
import type { HelioEvent } from '../../../src/lib/domain';

const NOW = new Date(2026, 11, 30, 9, 15).getTime();
const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).getTime();

const set = {
	load: { kind: 'implement', kg: 12, count: 2 } as const,
	reps: 10,
	holdS: null
};
const bench: PastExercise = {
	exerciseId: 'dumbbell-bench-press',
	mode: 'load_reps',
	restS: 90,
	rung: 'load',
	sets: [set, { ...set, reps: 9 }]
};
const plank: PastExercise = {
	exerciseId: 'plank',
	mode: 'isometric',
	restS: 60,
	rung: 'reps',
	sets: [{ load: { kind: 'none' }, reps: null, holdS: 40 }]
};

const build = (day: string, now = NOW) =>
	buildPastSession({ sessionId: 'past-1', day, now, exercises: [bench, plank] });
const asLog = (es: ReturnType<typeof build>) =>
	es.map((e, i) => ({ ...e, id: `e${i}`, v: 1 })) as HelioEvent[];

describe('buildPastSession', () => {
	it('writes a free session: empty plan, one block per exercise, its sets, the end', () => {
		const es = build('2026-12-29');
		expect(es.map((e) => e.type)).toEqual([
			'SessionStarted',
			'BlockAdded',
			'SetLogged',
			'SetLogged',
			'BlockAdded',
			'SetLogged',
			'SessionEnded'
		]);
		const s = sessionState(asLog(es), 'past-1')!;
		expect(s.status).toBe('ended');
		expect(s.free).toBe(true);
		expect(s.plan.name).toBe('Séance libre');
		expect(s.blocks.map((b) => [b.block.exerciseId, b.sets.length])).toEqual([
			['dumbbell-bench-press', 2],
			['plank', 1]
		]);
		expect(s.position).toBeNull();
		const sets = effectiveSets(asLog(es));
		expect(sets.map((x) => x.setIndex)).toEqual([0, 1, 0]);
		expect(sets[1].result).toMatchObject({ reps: 9, holdS: null, rir: null, side: 'both' });
		expect(sets[2].result).toMatchObject({ mode: 'isometric', reps: null, holdS: 40 });
	});

	it('sets no target the user never had', () => {
		const b = build('2026-12-29')[1];
		expect(b.type === 'BlockAdded' && b.payload.block.sets[1]).toMatchObject({
			repsMin: null,
			repsMax: null,
			plannedReps: 9,
			rirTarget: null,
			source: 'user',
			suggestionId: null
		});
	});

	it('starts at 18:30 on a past day, with increasing times', () => {
		const times = build('2026-12-29').map((e) => e.at!);
		expect(times[0]).toBe(at(29, 18, 30));
		expect([...times].sort((a, b) => a - b)).toEqual(times);
		expect(new Set(times).size).toBe(times.length);
		expect(times.at(-1)!).toBeLessThan(at(29, 19, 0));
	});

	it('ends now when the day is today', () => {
		const times = build('2026-12-30').map((e) => e.at!);
		expect(times.at(-1)).toBe(NOW);
		expect(times[0]).toBeLessThan(NOW);
		expect([...times].sort((a, b) => a - b)).toEqual(times);
	});

	it('stays inside today just after midnight', () => {
		const now = at(30, 0, 1);
		const times = build('2026-12-30', now).map((e) => e.at!);
		expect(times[0]).toBeGreaterThanOrEqual(at(30, 0, 0));
		expect(times.at(-1)).toBe(now);
	});
});

describe('validatePast', () => {
	const check = (exercises: PastExercise[], day = '2026-12-29', now = NOW) =>
		validatePast({ day, now, exercises });

	it('accepts a filled session', () => {
		expect(check([bench, plank])).toBeNull();
	});

	it('refuses an empty session, an empty exercise, a zero set, a day out of the window', () => {
		expect(check([])).toBe('no_exercise');
		expect(check([{ ...bench, sets: [] }])).toBe('no_set');
		expect(check([{ ...bench, sets: [{ ...set, reps: 0 }] }])).toBe('no_value');
		expect(check([{ ...plank, sets: [{ ...plank.sets[0], holdS: 0 }] }])).toBe('no_value');
		expect(check([bench], '2026-12-31')).toBe('bad_day');
	});
});
