// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ThemeModule from '$lib/ui/theme';

let T: typeof ThemeModule;

type Listener = (e: { matches: boolean }) => void;
let light = false;
let listeners: Listener[] = [];

beforeEach(async () => {
	vi.resetModules();
	light = false;
	listeners = [];
	localStorage.clear();
	document.head.innerHTML = '<meta name="theme-color" content="#000000">';
	vi.stubGlobal('matchMedia', (q: string) => ({
		get matches() {
			return q.includes('prefers-color-scheme: light') ? light : false;
		},
		media: q,
		addEventListener: (_: string, l: Listener) => listeners.push(l),
		removeEventListener: () => {}
	}));
	T = await import('$lib/ui/theme');
});
afterEach(() => vi.unstubAllGlobals());

const meta = () => document.querySelector('meta[name="theme-color"]')!.getAttribute('content');

describe('theme', () => {
	it('resolves modes', () => {
		expect(T.resolveTheme('dark', true)).toBe('dark');
		expect(T.resolveTheme('light', false)).toBe('light');
		expect(T.resolveTheme('system', true)).toBe('light');
		expect(T.resolveTheme('system', false)).toBe('dark');
	});

	it('setTheme applies data-theme, persists and updates theme-color', () => {
		T.setTheme('light');
		expect(document.documentElement.dataset.theme).toBe('light');
		expect(localStorage.getItem(T.THEME_STORAGE_KEY)).toBe('light');
		expect(meta()).toBe(T.THEME_COLOR.light);
		T.setTheme('dark');
		expect(document.documentElement.dataset.theme).toBe('dark');
		expect(meta()).toBe(T.THEME_COLOR.dark);
	});

	it('System follows prefers-color-scheme without reload', () => {
		T.setTheme('system');
		expect(document.documentElement.dataset.theme).toBe('dark');
		light = true;
		listeners.forEach((l) => l({ matches: true }));
		expect(document.documentElement.dataset.theme).toBe('light');
		expect(T.getResolvedTheme()).toBe('light');
	});

	it('ignores system changes when a theme is forced', () => {
		T.setTheme('dark');
		light = true;
		listeners.forEach((l) => l({ matches: true }));
		expect(document.documentElement.dataset.theme).toBe('dark');
	});

	it('initTheme restores the stored choice, defaulting to dark', () => {
		T.initTheme();
		expect(T.getTheme()).toBe('dark');
		localStorage.setItem(T.THEME_STORAGE_KEY, 'light');
		T.initTheme();
		expect(T.getTheme()).toBe('light');
		expect(document.documentElement.dataset.theme).toBe('light');
		localStorage.setItem(T.THEME_STORAGE_KEY, 'garbage');
		T.initTheme();
		expect(T.getTheme()).toBe('dark');
	});

	it('notifies subscribers', () => {
		const fn = vi.fn();
		const off = T.subscribeTheme(fn);
		T.setTheme('light');
		expect(fn).toHaveBeenLastCalledWith('light', 'light');
		off();
		T.setTheme('dark');
		expect(fn).toHaveBeenCalledTimes(1);
	});
});
