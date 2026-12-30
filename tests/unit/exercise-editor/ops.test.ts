import { describe, expect, it } from 'vitest';
import {
	addSet,
	dragTarget,
	isUniform,
	patchRest,
	setCount,
	moveId,
	patchSet,
	removeSet,
	schemeText,
	shiftId,
	swipeRemoves,
	type EditorSet
} from '$lib/exercise-editor';

const set = (reps: number, kg = 10): EditorSet => ({
	load: { kind: 'implement', kg, count: 2 },
	reps,
	holdS: null
});

describe('order', () => {
	it('moves an id to a position', () => {
		expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
		expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
	});

	it('returns null when nothing moves', () => {
		expect(moveId(['a', 'b'], 'a', 0)).toBeNull();
		expect(moveId(['a', 'b'], 'x', 1)).toBeNull();
		expect(shiftId(['a', 'b'], 'a', -1)).toBeNull();
		expect(shiftId(['a', 'b'], 'b', 1)).toBeNull();
	});

	it('shifts one step', () => {
		expect(shiftId(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
	});
});

describe('sets', () => {
	it('adds a copy of the last set, up to the cap', () => {
		expect(addSet([set(8), set(6, 12)])).toEqual([set(8), set(6, 12), set(6, 12)]);
		const full = Array.from({ length: 10 }, () => set(8));
		expect(addSet(full)).toBe(full);
	});

	it('removes a set but keeps one, and never a done one', () => {
		const sets = [set(1), set(2), set(3)];
		expect(removeSet(sets, 1)).toEqual([set(1), set(3)]);
		expect(removeSet([set(1)], 0)).toEqual([set(1)]);
		expect(removeSet(sets, 0, 1)).toBe(sets);
		expect(removeSet(sets, 1, 1)).toEqual([set(1), set(3)]);
	});

	it('patches an open set only', () => {
		const sets = [set(8), set(8)];
		expect(patchSet(sets, 1, { reps: 9 })[1].reps).toBe(9);
		expect(patchSet(sets, 0, { reps: 9 }, 1)).toBe(sets);
	});

	it('summarises the sets', () => {
		expect(schemeText([set(8), set(8)])).toBe('2\u00a0séries · 8');
		expect(schemeText([set(8)])).toBe('1\u00a0série · 8');
		expect(schemeText([set(8), set(6)])).toBe('2\u00a0séries · 8 / 6');
		const hold: EditorSet = { load: { kind: 'none' }, reps: null, holdS: 45 };
		expect(schemeText([hold, hold, hold])).toBe('3\u00a0séries · 45\u00a0s');
	});
});

describe('gestures', () => {
	it('removes on a long or fast swipe to the left only', () => {
		expect(swipeRemoves(-200, 360, 400)).toBe(true);
		expect(swipeRemoves(-60, 360, 50)).toBe(true);
		expect(swipeRemoves(-60, 360, 400)).toBe(false);
		expect(swipeRemoves(250, 360, 50)).toBe(false);
	});

	it('finds the drop position from the dragged centre', () => {
		const mids = [50, 150, 250];
		expect(dragTarget(mids, 0, 60)).toBe(0);
		expect(dragTarget(mids, 0, 110)).toBe(1);
		expect(dragTarget(mids, 2, -210)).toBe(0);
	});
});

describe('all sets at once', () => {
	it('is uniform when every set still to do is the same, whatever was already done', () => {
		expect(isUniform([set(10), set(10)])).toBe(true);
		expect(isUniform([set(10), set(8)])).toBe(false);
		expect(isUniform([set(10), set(10, 12)])).toBe(false);
		expect(isUniform([set(12), set(10), set(10)], 1)).toBe(true);
	});

	it('changes the number of sets, never below one left to do nor above the maximum', () => {
		expect(setCount([set(10)], 3)).toEqual([set(10), set(10), set(10)]);
		expect(setCount([set(10), set(8), set(6)], 1)).toEqual([set(10)]);
		expect(setCount([set(12), set(10)], 0, 1)).toEqual([set(12), set(10)]);
		expect(setCount([set(10)], 40)).toHaveLength(10);
	});

	it('patches every set still to do', () => {
		expect(patchRest([set(12), set(10), set(10)], { reps: 8 }, 1)).toEqual([
			set(12),
			set(8),
			set(8)
		]);
	});
});
