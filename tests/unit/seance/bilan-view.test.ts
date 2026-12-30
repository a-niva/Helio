import { describe, expect, it } from 'vitest';
import { bilanView, countAt } from '../../../src/routes/seance/bilan/view';
import type { SessionState } from '$lib/db';
import { planComplete } from '$lib/session/view';

const rec = (id: string) => ({
	exerciseId: id,
	name: id,
	text: '20 kg × 10',
	before: 'avant : 18 kg'
});

describe('bilanView', () => {
	it('picks the record variant with the record count', () => {
		const v = bilanView([rec('a'), rec('b')], 9, false);
		expect(v).toMatchObject({ variant: 'record', title: 'Bien joué', big: 2 });
		expect(v.records).toHaveLength(2);
	});
	it('picks the sober variant with the set count when there is no record', () => {
		expect(bilanView([], 9, true)).toEqual({
			variant: 'complete',
			title: 'Séance complète',
			big: 9,
			records: []
		});
	});
	it('does not claim a complete session when sets are left', () => {
		expect(bilanView([], 1, false).title).toBe('Séance terminée');
	});
});

describe('planComplete', () => {
	const block = (blockId: string, planned: number, done: number, skipped = false) => ({
		block: { blockId, sets: Array.from({ length: planned }) },
		sets: Array.from({ length: done }),
		skipped
	});
	const session = (blocks: ReturnType<typeof block>[], free = false) =>
		({ free, blocks }) as unknown as SessionState;

	it('is true only when every planned set is done', () => {
		expect(planComplete(session([block('a', 2, 2), block('b', 1, 1)]))).toBe(true);
		expect(planComplete(session([block('a', 2, 2), block('b', 2, 1)]))).toBe(false);
	});
	it('is false with a skipped exercise', () => {
		expect(planComplete(session([block('a', 2, 2), block('b', 2, 0, true)]))).toBe(false);
	});
	it('follows a replaced or postponed exercise to its copy', () => {
		expect(planComplete(session([block('a', 3, 1, true), block('a+1', 2, 2)]))).toBe(true);
		expect(planComplete(session([block('a', 3, 1, true), block('a+1', 2, 1)]))).toBe(false);
	});
	it('ignores open exercises, which have no planned total', () => {
		expect(planComplete(session([block('a', 1, 1), block('x1o', 1, 0, true)]))).toBe(true);
	});
	it('is never true for a free session', () => {
		expect(planComplete(session([block('x1o', 1, 1)], true))).toBe(false);
	});
});

describe('countAt', () => {
	it('ramps from 0 to N and holds', () => {
		expect(countAt(4, 0, 600)).toBe(0);
		expect(countAt(4, 300, 600)).toBe(2);
		expect(countAt(4, 600, 600)).toBe(4);
		expect(countAt(4, 900, 600)).toBe(4);
	});
});
