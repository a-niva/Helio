import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { createJournal, HelioDB, type EffectiveSet, type Journal } from '$lib/db';
import type { Load } from '$lib/domain';
import { buildDemoPlan } from '$lib/session/demo-plan';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';
import {
	coachDelta,
	isRecordSet,
	lastTimeShort,
	nextChange
} from '../../../src/routes/seance/seance-view';

const NB = ' ';
const pair = (kg: number): Load => ({ kind: 'implement', kg, count: 2 });

describe('coachDelta', () => {
	it('loads: arrow and kg difference (per dumbbell for a pair)', () => {
		const eq = EXAMPLE_EQUIPMENT;
		expect(coachDelta({ field: 'load', value: pair(18), previous: pair(16) }, eq)).toBe(
			`↑2${NB}kg`
		);
		expect(coachDelta({ field: 'load', value: pair(15), previous: pair(17.5) }, eq)).toBe(
			`↓2,5${NB}kg`
		);
		expect(
			coachDelta(
				{
					field: 'load',
					value: { kind: 'barbell', totalKg: 42 },
					previous: { kind: 'barbell', totalKg: 40 }
				},
				eq
			)
		).toBe(`↑2${NB}kg`);
	});

	it('reps and holds: signed difference with its unit', () => {
		const eq = EXAMPLE_EQUIPMENT;
		expect(coachDelta({ field: 'reps', value: 11, previous: 10 }, eq)).toBe(`+1${NB}rep`);
		expect(coachDelta({ field: 'reps', value: 8, previous: 10 }, eq)).toBe(`−2${NB}reps`);
		expect(coachDelta({ field: 'hold', value: 35, previous: 30 }, eq)).toBe(`+5${NB}s`);
	});

	it('nothing when unchanged, without « avant », or for other fields', () => {
		const eq = EXAMPLE_EQUIPMENT;
		expect(coachDelta({ field: 'load', value: pair(16), previous: pair(16) }, eq)).toBeNull();
		expect(coachDelta({ field: 'reps', value: 10, previous: null }, eq)).toBeNull();
		expect(coachDelta({ field: 'sets', value: 4, previous: 3 }, eq)).toBeNull();
		expect(coachDelta({ field: 'reps', value: 10, previous: pair(2) }, eq)).toBeNull();
		expect(coachDelta(null, eq)).toBeNull();
	});
});

describe('nextChange', () => {
	it('an in-session correction of the next set: load first, then reps', () => {
		const eq = EXAMPLE_EQUIPMENT;
		const planned = { load: pair(16), plannedReps: 9 };
		expect(nextChange(planned, { load: pair(14), plannedReps: 9 }, eq)).toBe(`↓2${NB}kg`);
		expect(nextChange(planned, { load: pair(16), plannedReps: 8 }, eq)).toBe(`\u22121${NB}rep`);
	});

	it('no pill for the set as planned (a descending 10 → 9 scheme is not a change)', () => {
		const eq = EXAMPLE_EQUIPMENT;
		const set2 = { load: pair(16), plannedReps: 9 };
		expect(nextChange(set2, set2, eq)).toBeNull();
		expect(nextChange(undefined, set2, eq)).toBeNull();
	});
});

describe('lastTimeShort', () => {
	const set = (reps: number, load: Load) =>
		({ result: { mode: 'load_reps', load, reps, holdS: null, rir: null } }) as EffectiveSet;
	const thursday = new Date('2026-12-10T18:00:00').getTime();

	it('weekday within the week, same set index (last one when the session was shorter)', () => {
		const prev = {
			sessionId: 's',
			endedAt: thursday,
			sets: [set(11, pair(18)), set(10, pair(18))]
		};
		const now = thursday + 3 * 86_400_000;
		expect(lastTimeShort(prev, 0, EXAMPLE_EQUIPMENT, now)).toBe(
			`Jeudi${NB}: 2${NB}×${NB}18${NB}kg${NB}×${NB}11`
		);
		expect(lastTimeShort(prev, 4, EXAMPLE_EQUIPMENT, now)).toMatch(new RegExp(`×${NB}10$`));
	});

	it('the date beyond 6 days, null without history', () => {
		const prev = { sessionId: 's', endedAt: thursday, sets: [set(11, { kind: 'none' })] };
		expect(lastTimeShort(prev, 0, EXAMPLE_EQUIPMENT, thursday + 9 * 86_400_000)).toBe(
			`10 déc.${NB}: 11${NB}reps`
		);
		expect(lastTimeShort(null, 0, EXAMPLE_EQUIPMENT, thursday)).toBeNull();
	});
});

describe('isRecordSet', () => {
	let n = 0;
	let t = 9_000_000;
	let journal: Journal;
	const controllers: SessionController[] = [];

	async function mk() {
		const c = createSessionController({ journal, now: () => t, tickMs: 1_000_000 });
		controllers.push(c);
		await c.attach();
		await c.startSession(buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: true }));
		return c;
	}
	const rec = (c: SessionController) =>
		isRecordSet(c.events, c.session!, c.lastSet, EXAMPLE_EQUIPMENT);

	beforeEach(async () => {
		const database = new HelioDB(`v1-rec-${n++}`);
		await database.open();
		journal = createJournal(database, { now: () => t });
	});
	afterEach(() => {
		for (const c of controllers.splice(0)) c.detach();
	});

	it('no record the first time; the set that beats history is one, a tie after it is not', async () => {
		const first = await mk();
		await first.validate({ reps: 12 });
		expect(rec(first)).toBe(false);
		await first.finish();
		t += 4 * 60 * 60_000;
		const second = await mk();
		await second.validate({ reps: 11 });
		expect(rec(second)).toBe(false);
		await second.skipRest();
		await second.validate({ reps: 14 });
		expect(rec(second)).toBe(true);
		await second.skipRest();
		await second.validate({ reps: 14 });
		expect(rec(second)).toBe(false);
		await second.skipRest();
	});
});
