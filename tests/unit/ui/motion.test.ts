// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	celebrate,
	celebrateWhenSettled,
	durationToken,
	isViewTransitionActive,
	prefersReducedMotion,
	startExclusiveTransition,
	transitionSettled,
	VT_NAMES,
	withTransition
} from '$lib/ui/motion';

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
			return { updateCallbackDone: Promise.resolve(), finished: Promise.resolve() };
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
			startViewTransition: () => ({
				updateCallbackDone: Promise.reject(new Error('skipped')),
				finished: Promise.resolve()
			})
		});
		await expect(withTransition(() => {})).resolves.toBeUndefined();
	});
});

describe('exclusive transitions', () => {
	it('never starts a second view transition while one runs', async () => {
		let finish!: () => void;
		const finished = new Promise<void>((r) => (finish = r));
		const start = vi.fn((cb: () => void) => {
			cb();
			return { updateCallbackDone: Promise.resolve(), finished };
		});
		Object.assign(document, { startViewTransition: start });
		expect(startExclusiveTransition(() => {})).not.toBeNull();
		expect(isViewTransitionActive()).toBe(true);
		const fn = vi.fn();
		await withTransition(fn);
		expect(start).toHaveBeenCalledTimes(1);
		expect(fn).toHaveBeenCalledTimes(1);
		let settled = false;
		void transitionSettled().then(() => (settled = true));
		await Promise.resolve();
		expect(settled).toBe(false);
		finish();
		await transitionSettled();
		expect(isViewTransitionActive()).toBe(false);
	});
});

describe('celebrateWhenSettled', () => {
	it('starts the stamp only after the view transition finished', async () => {
		let finish!: () => void;
		const finished = new Promise<void>((r) => (finish = r));
		Object.assign(document, {
			startViewTransition: () => ({ updateCallbackDone: Promise.resolve(), finished })
		});
		startExclusiveTransition(() => {});
		const node = document.createElement('span');
		const act = celebrateWhenSettled(node, 'set');
		await Promise.resolve();
		expect(node.classList.contains('m-celebrate')).toBe(false);
		expect(node.style.opacity).toBe('0');
		finish();
		await transitionSettled();
		await Promise.resolve();
		expect(node.classList.contains('m-celebrate')).toBe(true);
		expect(node.style.opacity).toBe('');
		act.destroy();
	});
});

describe('motion helpers', () => {
	it('detects reduced motion', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		expect(prefersReducedMotion()).toBe(true);
	});

	it('names the shared elements', () => {
		expect(VT_NAMES.heroNumber).toBe('hero-number');
		expect(VT_NAMES.exerciseTitle).toBe('exercise-title');
		expect(VT_NAMES.set(3)).toBe('set-3');
	});

	it('falls back when a duration token is not defined', () => {
		expect(durationToken('--d-3', 200)).toBe(200);
	});
});

describe('celebrate', () => {
	const mk = () => {
		const el = document.createElement('div');
		document.body.append(el);
		return el;
	};

	it("'set' stamps the node and resolves once it has landed", async () => {
		vi.useFakeTimers();
		const el = mk();
		const c = celebrate(el, 'set');
		expect(el.classList.contains('m-celebrate')).toBe(true);
		expect(el.classList.contains('m-celebrate-record')).toBe(false);
		expect(el.querySelector('.m-ripple')).toBeNull();
		let done = false;
		void c.finished.then(() => (done = true));
		await vi.advanceTimersByTimeAsync(400);
		expect(done).toBe(true);
		vi.useRealTimers();
	});

	it("settle 'upright' lands straight (message), the default keeps the stamp's tilt", () => {
		const el = mk();
		const c = celebrate(el, { kind: 'record', settle: 'upright' });
		expect(el.classList.contains('m-celebrate-upright')).toBe(true);
		expect(el.classList.contains('m-celebrate-record')).toBe(true);
		c.update('set');
		expect(el.classList.contains('m-celebrate-upright')).toBe(true);
		c.destroy();
		const stamp = mk();
		celebrate(stamp, 'set');
		expect(stamp.classList.contains('m-celebrate-upright')).toBe(false);
	});

	it("'record' adds a red ring, removed when the stamp lands", async () => {
		vi.useFakeTimers();
		const el = mk();
		const c = celebrate(el, 'record');
		expect(el.classList.contains('m-celebrate-record')).toBe(true);
		const ring = el.querySelector('.m-ripple');
		expect(ring?.classList.contains('m-ripple-pr')).toBe(true);
		expect(ring?.getAttribute('aria-hidden')).toBe('true');
		expect(el.style.position).toBe('relative');
		await vi.advanceTimersByTimeAsync(500);
		await c.finished;
		expect(el.querySelector('.m-ripple')).toBeNull();
		c.destroy();
		expect(el.classList.contains('m-celebrate')).toBe(false);
		expect(el.style.position).toBe('');
		vi.useRealTimers();
	});

	it('replays through update (Svelte action) and ends on animationend', async () => {
		const el = mk();
		const c = celebrate(el, 'set');
		c.update('record');
		expect(el.querySelectorAll('.m-ripple')).toHaveLength(1);
		el.dispatchEvent(new Event('animationend'));
		await c.finished;
		expect(el.querySelector('.m-ripple')).toBeNull();
		expect(el.classList.contains('m-celebrate')).toBe(true);
	});

	it('reduced motion: no ring, only the fade from motion.css', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		const el = mk();
		celebrate(el, 'record');
		expect(el.classList.contains('m-celebrate')).toBe(true);
		expect(el.querySelector('.m-ripple')).toBeNull();
	});
});
