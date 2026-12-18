import { describe, expect, it } from 'vitest';
import { shiftOrder } from '$lib/today/reorder';

describe('shiftOrder', () => {
	const all = ['a', 'b', 'c', 'd'];
	it('swaps with the neighbour', () => {
		expect(shiftOrder(all, new Set(), 'b', -1)).toEqual(['b', 'a', 'c', 'd']);
		expect(shiftOrder(all, new Set(), 'b', 1)).toEqual(['a', 'c', 'b', 'd']);
	});
	it('refuses the first up and the last down', () => {
		expect(shiftOrder(all, new Set(), 'a', -1)).toBeNull();
		expect(shiftOrder(all, new Set(), 'd', 1)).toBeNull();
	});
	it('skips removed exercises', () => {
		expect(shiftOrder(all, new Set(['b']), 'c', -1)).toEqual(['c', 'b', 'a', 'd']);
		expect(shiftOrder(all, new Set(['c']), 'b', 1)).toEqual(['a', 'd', 'c', 'b']);
	});
	it('ignores a removed or unknown id', () => {
		expect(shiftOrder(all, new Set(['b']), 'b', 1)).toBeNull();
		expect(shiftOrder(all, new Set(), 'z', 1)).toBeNull();
	});
});
