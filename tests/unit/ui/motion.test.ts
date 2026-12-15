// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { durationToken, prefersReducedMotion, VT_NAMES, withTransition } from '$lib/ui/motion';

afterEach(() => {
	vi.unstubAllGlobals();
	delete (document as { startViewTransition?: unknown }).startViewTransition;
});

describe('withTransition', () => {
	it('falls back to a plain call without the View Transitions API', async () => {
		const fn = vi.fn();
		await withTransition(fn);
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it('wraps the update in document.startViewTransition when available', async () => {
		const start = vi.fn((cb: () => void) => {
			cb();
			return { updateCallbackDone: Promise.resolve() };
		});
		Object.assign(document, { startViewTransition: start });
		const fn = vi.fn();
		await withTransition(fn);
		expect(start).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it('still runs the update if the transition throws', async () => {
		Object.assign(document, {
			startViewTransition: () => {
				throw new Error('nope');
			}
		});
		const fn = vi.fn();
		await withTransition(fn);
		expect(fn).toHaveBeenCalledTimes(1);
	});

	it('does not reject when the transition is skipped', async () => {
		Object.assign(document, {
			startViewTransition: () => ({ updateCallbackDone: Promise.reject(new Error('skipped')) })
		});
		await expect(withTransition(() => {})).resolves.toBeUndefined();
	});
});

describe('motion helpers', () => {
	it('detects reduced motion', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		expect(prefersReducedMotion()).toBe(true);
	});

	it('names the shared elements', () => {
		expect(VT_NAMES.counter).toBe('counter');
		expect(VT_NAMES.set(3)).toBe('set-3');
	});

	it('falls back when a duration token is not defined', () => {
		expect(durationToken('--d-3', 200)).toBe(200);
	});
});
