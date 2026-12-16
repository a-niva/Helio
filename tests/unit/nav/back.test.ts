import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/navigation', () => ({ afterNavigate: vi.fn(), goto: vi.fn(async () => {}) }));
vi.mock('$app/paths', () => ({ resolve: (p: string) => p }));

const store = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
	getItem: (k: string) => store.get(k) ?? null,
	setItem: (k: string, v: string) => void store.set(k, v)
});
const back = vi.fn();
vi.stubGlobal('history', { back });

import { goto } from '$app/navigation';
import { goBack, nextDepth } from '$lib/nav/back';

beforeEach(() => {
	store.clear();
	back.mockClear();
	vi.mocked(goto).mockClear();
});

describe('nextDepth', () => {
	it('resets on enter', () => expect(nextDepth(3, 'enter')).toBe(0));
	it('increments on link and goto', () => {
		expect(nextDepth(0, 'link')).toBe(1);
		expect(nextDepth(1, 'goto')).toBe(2);
	});
	it('keeps depth on replaced navigation', () => expect(nextDepth(2, 'goto', 0, true)).toBe(2));
	it('follows popstate delta and never goes below 0', () => {
		expect(nextDepth(2, 'popstate', -1)).toBe(1);
		expect(nextDepth(1, 'popstate', 1)).toBe(2);
		expect(nextDepth(0, 'popstate', -2)).toBe(0);
	});
});

describe('goBack', () => {
	it('uses history.back when depth > 0', () => {
		store.set('helio.navDepth', '2');
		goBack('/progres');
		expect(back).toHaveBeenCalledOnce();
		expect(goto).not.toHaveBeenCalled();
	});
	it('falls back with replaceState on a direct entry', () => {
		goBack('/progres');
		expect(back).not.toHaveBeenCalled();
		expect(goto).toHaveBeenCalledWith('/progres', { replaceState: true });
	});
});
