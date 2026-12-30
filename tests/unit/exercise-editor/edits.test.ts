import { describe, expect, it } from 'vitest';
import type { ExerciseBlock, HelioEvent, PlannedSet, SessionPlan } from '$lib/domain';
import { FREE_TEMPO } from '$lib/domain';
import {
	applySets,
	dayEditEvent,
	entriesOf,
	hasEdits,
	mergeDayEntries,
	nextDateOf,
	readDayEdit,
	sessionEntries,
	assemblePlan,
	reorderEntries,
	setEntrySets,
	toEditorSets,
	type Entry
} from '$lib/exercise-editor';

const set = (index: number, reps = 10): PlannedSet => ({
	index,
	mode: 'bodyweight_reps',
	load: { kind: 'none' },
	repsMin: 8,
	repsMax: 12,
	plannedReps: reps,
	holdS: null,
	tempo: FREE_TEMPO,
	rirTarget: 2,
	source: 'coach',
	suggestionId: 'g1'
});
const block = (id: string, exerciseId: string, n = 3, reps = 10): ExerciseBlock => ({
	blockId: id,
	exerciseId,
	sets: Array.from({ length: n }, (_, i) => set(i, reps)),
	restS: 90,
	supersetWith: null,
	rung: 'reps'
});
const plan = (blocks: ExerciseBlock[], sessionId = 'S1'): SessionPlan => ({
	sessionId,
	name: 'Haut A',
	blocks,
	estimatedMin: 30,
	checks: []
});
const base = () => plan([block('S1-b0', 'a'), block('S1-b1', 'b'), block('S1-b2', 'c')]);
const keys = (es: readonly Entry[]) => es.map((e) => e.key);

describe('set values', () => {
	it('keeps untouched sets and marks changed ones as the user’s', () => {
		const b = block('x', 'a', 2);
		const values = toEditorSets(b);
		values[1] = { ...values[1], reps: 20 };
		const out = applySets(b, [...values, values[1]]);
		expect(out.sets[0]).toEqual(b.sets[0]);
		expect(out.sets[1]).toMatchObject({
			index: 1,
			plannedReps: 20,
			repsMin: null,
			repsMax: null,
			source: 'user',
			suggestionId: null
		});
		expect(out.sets[2]).toMatchObject({ index: 2, plannedReps: 20 });
	});

	it('keeps the target range when only the number of sets changes', () => {
		const b = block('x', 'a', 3);
		expect(applySets(b, toEditorSets(b).slice(0, 2)).sets).toEqual(b.sets.slice(0, 2));
	});
});

describe('session edits', () => {
	it('keys entries by exercise, so a new session id keeps the edits', () => {
		expect(keys(entriesOf(base()))).toEqual(['a', 'b', 'c']);
		const later = plan([block('S2-b0', 'a'), block('S2-b1', 'b')], 'S2');
		const { kept, removed } = sessionEntries(entriesOf(later), { removed: ['a'] });
		expect(keys(kept)).toEqual(['b']);
		expect(keys(removed.map((r) => r.entry))).toEqual(['a']);
	});

	it('orders, replaces, changes sets and adds', () => {
		const added: Entry = { key: 'x1', block: block('n', 'd'), suggestion: null, touched: true };
		const picked: Entry = { key: 'z', block: block('p', 'e'), suggestion: null, touched: true };
		const { kept } = sessionEntries(entriesOf(base()), {
			order: ['x1', 'c', 'a', 'b'],
			replaced: { b: picked },
			added: [added],
			sets: { a: { exerciseId: 'a', sets: toEditorSets(block('', 'a', 1, 5)) } }
		});
		expect(keys(kept)).toEqual(['x1', 'c', 'a', 'b']);
		expect(kept[3].block).toMatchObject({ exerciseId: 'e', blockId: 'S1-b1' });
		expect(kept[2].block.sets).toHaveLength(1);
		expect(kept[2].touched).toBe(true);
	});

	it('ignores sets recorded for another exercise', () => {
		const { kept } = sessionEntries(entriesOf(base()), {
			sets: { a: { exerciseId: 'old', sets: toEditorSets(block('', 'a', 1)) } }
		});
		expect(kept[0].block.sets).toHaveLength(3);
	});

	it('drops an added exercise the coach now proposes itself', () => {
		const added: Entry = { key: 'x1', block: block('n', 'b'), suggestion: null, touched: true };
		expect(keys(sessionEntries(entriesOf(base()), { added: [added] }).kept)).toEqual([
			'a',
			'b',
			'c'
		]);
	});

	it('reorders and edits a saved list', () => {
		const entries = reorderEntries(entriesOf(base()), ['c', 'a', 'b']);
		expect(keys(entries)).toEqual(['c', 'a', 'b']);
		const out = setEntrySets(entries, 'a', toEditorSets(entries[1].block).slice(0, 1));
		expect(out[1]).toMatchObject({ touched: true });
		expect(out[1].block.sets).toHaveLength(1);
		expect(out[0]).toBe(entries[0]);
	});

	it('knows when nothing was edited', () => {
		expect(hasEdits({})).toBe(false);
		expect(hasEdits({ removed: [], avoid: ['a'] })).toBe(false);
		expect(hasEdits({ removed: ['a'] })).toBe(true);
	});

	it('assembles a plan with unique block ids and scales the duration', () => {
		const paired = base();
		paired.blocks[0] = { ...paired.blocks[0], supersetWith: 'S1-b1' };
		const added: Entry = { key: 'x1', block: block('n', 'd'), suggestion: null, touched: true };
		const { kept } = sessionEntries(entriesOf(paired), { removed: ['b'], added: [added] });
		const out = assemblePlan(paired, kept);
		expect(out.blocks.map((b) => b.blockId)).toEqual(['S1-b0', 'S1-b2', 'S1-x1']);
		expect(out.blocks[0].supersetWith).toBeNull();
		expect(out.estimatedMin).toBe(30);
		expect(assemblePlan(paired, kept.slice(0, 1)).estimatedMin).toBe(10);
	});
});

describe('day edit (Plan tab)', () => {
	const ev = (e: object, at: number) => ({ ...e, id: `e${at}`, at, v: 1 }) as HelioEvent;
	const WED = new Date(2026, 11, 16, 9, 0).getTime();

	it('targets the next occurrence of a weekday', () => {
		expect(nextDateOf(2, WED, false)).toBe('2026-12-16');
		expect(nextDateOf(2, WED, true)).toBe('2026-12-23');
		expect(nextDateOf(0, WED, false)).toBe('2026-12-21');
	});

	it('is read back for its date and session only, until cleared', () => {
		const entries = entriesOf(base());
		const save = ev(dayEditEvent('2026-12-16', 'Haut A', entries), WED - 1000);
		expect(readDayEdit([save], '2026-12-16', 'Haut A', WED)).toHaveLength(3);
		expect(readDayEdit([save], '2026-12-23', 'Haut A', WED)).toBeNull();
		expect(readDayEdit([save], '2026-12-16', 'Bas', WED)).toBeNull();
		const clear = ev(dayEditEvent('2026-12-16', 'Haut A', null), WED - 500);
		expect(readDayEdit([save, clear], '2026-12-16', 'Haut A', WED)).toBeNull();
	});

	it('is used up by a counted session, not by a false start', () => {
		const save = ev(dayEditEvent('2026-12-16', 'Haut A', entriesOf(base())), WED - 1000);
		const start = ev(
			{ type: 'SessionStarted', payload: { sessionId: 's', plan: base(), readiness: null } },
			WED - 900
		);
		const gone = ev({ type: 'SessionAbandoned', payload: { sessionId: 's' } }, WED - 800);
		expect(readDayEdit([save, start, gone], '2026-12-16', 'Haut A', WED)).not.toBeNull();
		const sets = Array.from({ length: 8 }, (_, i) =>
			ev(
				{
					type: 'SetLogged',
					payload: {
						sessionId: 's',
						blockId: 'S1-b0',
						exerciseId: 'a',
						setIndex: i,
						result: {
							mode: 'bodyweight_reps',
							load: { kind: 'none' },
							reps: 8,
							holdS: null,
							rir: null,
							tempo: FREE_TEMPO,
							side: 'both'
						},
						channel: 'tap',
						voiceFilled: []
					}
				},
				WED - 700 + i
			)
		);
		const end = ev({ type: 'SessionEnded', payload: { sessionId: 's', feeling: null } }, WED - 100);
		expect(readDayEdit([save, start, ...sets, end], '2026-12-16', 'Haut A', WED)).toBeNull();
	});

	it('takes the coach’s fresh values for the exercises the user did not change', () => {
		const saved = entriesOf(base());
		saved[1] = { ...saved[1], touched: true };
		const fresh = plan([block('S9-b0', 'a', 4), block('S9-b1', 'b', 4)], 'S9');
		const merged = mergeDayEntries([saved[1], saved[0], saved[2]], entriesOf(fresh));
		expect(keys(merged)).toEqual(['b', 'a', 'c']);
		expect(merged[0].block.sets).toHaveLength(3);
		expect(merged[1].block).toMatchObject({ blockId: 'S9-b0' });
		expect(merged[1].block.sets).toHaveLength(4);
		const out = assemblePlan(fresh, merged);
		expect(out.blocks.map((b) => b.blockId)).toEqual(['S9-b', 'S9-b0', 'S9-c']);
	});
});
