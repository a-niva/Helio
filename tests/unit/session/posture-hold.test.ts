import { describe, expect, it } from 'vitest';
import { setupHold, type SetupHoldInput } from '../../../src/lib/session/posture-hold';

const fresh: SetupHoldInput = {
	phase: 'set',
	blockId: 'x1',
	exerciseId: 'bb_bench_press',
	doneExerciseIds: [],
	count: null,
	sideStarted: false
};

describe('setupHold: the load screen stays until the first set really starts', () => {
	it('holds the first set of an exercise, nothing counted yet', () => {
		expect(setupHold(fresh)).toBe(true);
		expect(setupHold({ ...fresh, doneExerciseIds: ['pushup'] })).toBe(true);
	});

	it('leaves planned exercises to the sensor: their values were shown beforehand', () => {
		expect(setupHold({ ...fresh, blockId: 'b1' })).toBe(false);
		expect(setupHold({ ...fresh, blockId: 'b1+1' })).toBe(false);
	});

	it('lets go at the first number counted', () => {
		expect(setupHold({ ...fresh, count: 1 })).toBe(false);
	});

	it('leaves the following sets to the sensor', () => {
		expect(setupHold({ ...fresh, doneExerciseIds: ['bb_bench_press'] })).toBe(false);
	});

	it('does not hold once the left side is done', () => {
		expect(setupHold({ ...fresh, sideStarted: true })).toBe(false);
	});

	it('only concerns a rep set being set up', () => {
		for (const phase of ['rest', 'hold_ready', 'hold', 'pick', 'idle', 'summary'] as const)
			expect(setupHold({ ...fresh, phase })).toBe(false);
		expect(setupHold({ ...fresh, exerciseId: null })).toBe(false);
	});
});
