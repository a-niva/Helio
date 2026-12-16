import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import {
	balance,
	buildHistory,
	coachTrust,
	exerciseSeries,
	findRecords,
	regularity,
	sparkPoints,
	summarizeSets,
	weekStart
} from '$lib/progress';
import {
	DAY,
	EQUIPMENT,
	NOW,
	SETTINGS,
	kgLoad,
	resolved,
	result,
	sessionEvents,
	suggestion
} from './fixtures';

const pushups = (id: string, at: number, reps: number[]) =>
	sessionEvents({ id, at, exerciseId: 'push-up', sets: reps.map((r) => result(r)) });
const squats = (id: string, at: number, kg: number, reps: number[]) =>
	sessionEvents({
		id,
		at,
		exerciseId: 'goblet-squat',
		sets: reps.map((r) => result(r, kgLoad(kg)))
	});

describe('records', () => {
	it('the first session is the baseline, a better best set is a record', () => {
		const events = [
			...pushups('a', NOW - 21 * DAY, [10, 9]),
			...pushups('b', NOW - 14 * DAY, [10, 10]),
			...pushups('c', NOW - 7 * DAY, [12, 11]),
			...pushups('d', NOW - 2 * DAY, [11, 11])
		];
		const recs = findRecords(effectiveSets(events), EQUIPMENT);
		expect(recs.map((r) => r.sessionId)).toEqual(['c']);
		expect(recs[0].setEventId).toBe('c-set0');
	});

	it('compares loaded sets by load and reps', () => {
		const events = [
			...squats('a', NOW - 14 * DAY, 20, [10]),
			...squats('b', NOW - 7 * DAY, 22, [8]),
			...squats('c', NOW - 1 * DAY, 20, [10])
		];
		expect(findRecords(effectiveSets(events), EQUIPMENT).map((r) => r.sessionId)).toEqual(['b']);
	});

	it('a corrected set counts with its corrected value', () => {
		const events = [...pushups('a', NOW - 14 * DAY, [10]), ...pushups('b', NOW - 7 * DAY, [9])];
		events.push({
			id: 'c1',
			at: NOW,
			v: 1,
			type: 'SetCorrected',
			payload: { setEventId: 'b-set0', patch: { reps: 12 }, channel: 'tap' }
		} as never);
		expect(findRecords(effectiveSets(events), EQUIPMENT).map((r) => r.sessionId)).toEqual(['b']);
	});
});

describe('history', () => {
	it('lists finished sessions, most recent first, with duration, sets and records', () => {
		const events = [
			...pushups('a', NOW - 9 * DAY, [10, 10]),
			...pushups('b', NOW - 2 * DAY, [14, 12, 12]),
			...pushups('run', NOW, [5]).slice(0, 2) // still running: left out
		];
		const h = buildHistory(events, EQUIPMENT);
		expect(h.map((s) => s.sessionId)).toEqual(['b', 'a']);
		expect(h[0]).toMatchObject({ minutes: 40, setCount: 3, records: 1, name: 'Corps entier A' });
		expect(h[0].exercises[0]).toMatchObject({ name: 'Pompes', record: true });
		expect(h[1].records).toBe(0);
	});

	it('summarises sets with a shared load, in reps, or as holds', () => {
		const sum = (rs: ReturnType<typeof result>[]) =>
			summarizeSets(
				rs.map((r) => ({ result: r })),
				EQUIPMENT
			);
		expect(sum([result(12, kgLoad(24)), result(11, kgLoad(24))])).toBe(
			'24\u00a0kg\u00a0×\u00a012 · 11'
		);
		expect(sum([result(14), result(15)])).toBe('14 · 15\u00a0reps');
		expect(sum([result(0, { kind: 'none' }, 45), result(0, { kind: 'none' }, 40)])).toBe(
			'45\u00a0s · 40\u00a0s'
		);
	});

	it('is empty without any session', () => {
		expect(buildHistory([], EQUIPMENT)).toEqual([]);
	});
});

describe('progress series', () => {
	const events = [
		...squats('a', NOW - 35 * DAY, 14, [12, 12, 11]),
		...squats('b', NOW - 28 * DAY, 14, [12, 12, 12]),
		...squats('c', NOW - 21 * DAY, 16, [12, 11, 10]),
		...squats('d', NOW - 14 * DAY, 16, [12, 12, 11]),
		...squats('e', NOW - 7 * DAY, 18, [11, 10, 10])
	];
	const ctx = {
		now: NOW,
		events,
		catalog: undefined as never,
		equipment: EQUIPMENT,
		settings: SETTINGS
	};

	it('gives estimated strength with an ordered 80 % interval and a plain answer', async () => {
		const { EXERCISES } = await import('$lib/catalog');
		const c = { ...ctx, catalog: EXERCISES };
		const sets = effectiveSets(events).filter((s) => s.exerciseId === 'goblet-squat');
		const s = exerciseSeries(c, 'goblet-squat', { sets, recordSessions: new Set(['c']) })!;
		expect(s.kind).toBe('strength');
		expect(s.points).toHaveLength(5);
		for (const p of s.points) {
			expect(p.low).toBeLessThanOrEqual(p.y);
			expect(p.high).toBeGreaterThanOrEqual(p.y);
		}
		expect(s.points[2].record).toBe(true);
		expect(s.answer).toMatch(
			/^Squat gobelet\u00a0: force estimée .* → .*\u00a0kg en \d+\u00a0semaines\.$/
		);
		expect(s.confidence).not.toBeNull();
	});

	it('uses the best set in reps for bodyweight exercises', async () => {
		const { EXERCISES } = await import('$lib/catalog');
		const ev = [
			...pushups('a', NOW - 21 * DAY, [8, 8]),
			...pushups('b', NOW - 14 * DAY, [10, 9]),
			...pushups('c', NOW - 7 * DAY, [12, 10])
		];
		const sets = effectiveSets(ev);
		const s = exerciseSeries({ ...ctx, events: ev, catalog: EXERCISES }, 'push-up', {
			sets,
			recordSessions: new Set()
		})!;
		expect(s.kind).toBe('reps');
		expect(s.points.map((p) => p.y)).toEqual([8, 10, 12]);
		expect(s.answer).toContain('8 → 12\u00a0reps');
	});

	it('says so when there is a single session', async () => {
		const { EXERCISES } = await import('$lib/catalog');
		const ev = pushups('a', NOW - DAY, [8]);
		const s = exerciseSeries({ ...ctx, events: ev, catalog: EXERCISES }, 'push-up', {
			sets: effectiveSets(ev),
			recordSessions: new Set()
		})!;
		expect(s.answer).toContain('une seule séance');
	});
});

describe('balance', () => {
	it('flags the muscle under target over the last full weeks', () => {
		const monday = weekStart(NOW);
		const ev = [];
		for (let w = 1; w <= 4; w++) {
			const at = monday - w * 7 * DAY + 2 * DAY + 3_600_000 * 10;
			ev.push(...pushups(`p${w}`, at, [10, 10, 10, 10, 10, 10, 10, 10])); // chest 8 / week
			ev.push(...squats(`s${w}`, at + DAY, 16, w % 2 ? [10, 10, 10, 10, 10, 10, 10, 10] : [10]));
		}
		const b = balance(effectiveSets(ev), NOW, 'intermediate');
		expect(b.enough).toBe(true);
		expect(b.rows.find((r) => r.muscle === 'chest')!.under).toBe(0);
		expect(b.rows.find((r) => r.muscle === 'quads')!.under).toBe(2);
		expect(b.rows.find((r) => r.muscle === 'back')!.under).toBe(4);
		expect(b.answer).toContain('muscles sous la cible');
	});

	it('waits for a complete week', () => {
		const ev = pushups('a', NOW - 1_000, [10]);
		expect(balance(effectiveSets(ev), NOW, 'beginner').enough).toBe(false);
	});
});

describe('regularity', () => {
	it('counts weeks at the rhythm, with empty cells for pauses', () => {
		const monday = weekStart(NOW);
		const ev = [];
		for (const w of [1, 2, 3, 6])
			for (let k = 0; k < 3; k++)
				ev.push(...pushups(`r${w}${k}`, monday - w * 7 * DAY + k * DAY + 3_600_000 * 10, [10]));
		const r = regularity(effectiveSets(ev), NOW, 3);
		expect(r.streak).toBe(3);
		expect(r.cells.at(-1)).toMatchObject({ current: true, state: 'none' });
		expect(r.cells.filter((c) => c.state === 'none').length).toBe(3); // weeks 0, 4, 5
		expect(r.answer).toBe("3\u00a0semaines au rythme d'affilée.");
	});

	it('never blames: no streak gives a count of sessions', () => {
		const r = regularity(effectiveSets(pushups('a', NOW - 3 * DAY, [10])), NOW, 3);
		expect(r.answer).toBe('1\u00a0séance ces 4\u00a0dernières semaines.');
	});
});

describe('coach trust', () => {
	it('counts kept, modified and refused suggestions', () => {
		const ev = [
			suggestion('1', 'goblet-squat'),
			suggestion('2', 'goblet-squat'),
			suggestion('3', 'push-up'),
			suggestion('4', 'push-up'),
			resolved('1', 'accepted', NOW - 4 * DAY),
			resolved('2', 'modified', NOW - 3 * DAY),
			resolved('3', 'accepted', NOW - 2 * DAY),
			resolved('4', 'refused', NOW - DAY)
		];
		const t = coachTrust(ev);
		expect(t).toMatchObject({ accepted: 2, modified: 1, refused: 1, total: 4, keptPct: 50 });
		expect(t.answer).toBe('50\u00a0% de ses suggestions gardées telles quelles.');
		expect(t.running).toEqual([100, 50, (100 * 2) / 3, 50]);
	});

	it('does not answer before 3 suggestions', () => {
		expect(coachTrust([resolved('x', 'accepted')]).keptPct).toBeNull();
	});
});

describe('sparkPoints', () => {
	it('fits the box and flattens a constant series', () => {
		expect(sparkPoints([1, 2, 3])).toBe('2,22 32,12 62,2');
		expect(sparkPoints([5, 5])).toBe('2,12 62,12');
		expect(sparkPoints([])).toBe('');
	});
});

describe('library', () => {
	const none = new Set<never>();
	it('keeps only what is feasible with the equipment, by default', async () => {
		const { EXERCISES, feasibleExercises } = await import('$lib/catalog');
		const { filterLibrary } = await import('$lib/progress');
		const f = filterLibrary(EXERCISES, EQUIPMENT, { query: '', feasibleOnly: true, muscles: none });
		expect(f.map((x) => x.id).sort()).toEqual(
			feasibleExercises(EQUIPMENT)
				.map((x) => x.id)
				.sort()
		);
		expect(f.length).toBeLessThan(EXERCISES.length);
	});

	it('searches without accents or case and filters by muscle', async () => {
		const { EXERCISES } = await import('$lib/catalog');
		const { filterLibrary } = await import('$lib/progress');
		const all = { feasibleOnly: false, muscles: none };
		expect(
			filterLibrary(EXERCISES, EQUIPMENT, { ...all, query: 'ELASTIQUE' }).length
		).toBeGreaterThan(0);
		const quads = filterLibrary(EXERCISES, EQUIPMENT, {
			query: '',
			feasibleOnly: false,
			muscles: new Set(['quads'])
		});
		expect(quads.length).toBeGreaterThan(0);
		expect(quads.every((x) => x.primary.includes('quads'))).toBe(true);
	});
});
