/** Motion helpers (AUDIT-UX.md 1.7). Durations and easings live in tokens.css (--d-*, --e-*). */

/**
 * view-transition-name values (single source). A name must be carried by at most one mounted
 * element at a time: `hero-number` is the giant counter, the rest timer and the isometric chrono.
 */
export const VT_NAMES = {
	heroNumber: 'hero-number',
	exerciseTitle: 'exercise-title',
	handBody: 'hand-body',
	handDock: 'hand-dock',
	tabs: 'app-tabs',
	sessionHeader: 'session-header',
	set: (n: number) => `set-${n}`
} as const;

export function prefersReducedMotion(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Reads a duration token (e.g. '--d-3') in ms; falls back when CSS is not loaded. */
export function durationToken(name: string, fallback: number): number {
	if (typeof document === 'undefined') return fallback;
	const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
	const n = parseFloat(v);
	if (Number.isNaN(n)) return fallback;
	return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
}

let activeTransition: ViewTransition | null = null;

/** True while any view transition (route change or session phase) is running. */
export function isViewTransitionActive(): boolean {
	return activeTransition !== null;
}

/** Resolves once the running view transition (if any) has finished. Never rejects. */
export function transitionSettled(): Promise<void> {
	const t = activeTransition;
	return t?.finished ? t.finished.then(noop, noop) : Promise.resolve();
}

const noop = () => undefined;

/**
 * The one entry point to document.startViewTransition: returns null (nothing started) when the
 * API is missing or another transition is running, so two never overlap.
 */
export function startExclusiveTransition(
	update: () => void | Promise<void>
): ViewTransition | null {
	const doc = typeof document === 'undefined' ? undefined : document;
	if (!doc || typeof doc.startViewTransition !== 'function' || activeTransition) return null;
	let t: ViewTransition;
	try {
		t = doc.startViewTransition(update);
	} catch {
		return null;
	}
	activeTransition = t;
	const release = () => {
		if (activeTransition === t) activeTransition = null;
	};
	if (t.finished) t.finished.then(release, release);
	else release();
	return t;
}

/**
 * Runs a DOM-changing function inside a view transition (Chrome Android >= 111) so shared
 * elements morph in place. Falls back to a plain call (also while a route transition runs).
 * Under reduced motion the CSS in motion.css turns the morph into a cross-fade. Never throws
 * because of the transition.
 */
export function withTransition(update: () => void | Promise<void>): Promise<void> {
	const t = startExclusiveTransition(update);
	if (!t) return Promise.resolve(update());
	return t.updateCallbackDone.catch(() => undefined);
}

/** Svelte `out:` transition parameters read from the duration tokens (single source of truth). */
function easeOut(t: number): number {
	// Approximation of --e-out (cubic-bezier .2 .8 .2 1) good enough for a 120-200 ms exit.
	return 1 - Math.pow(1 - t, 3);
}

/** Toast and banner exit: fades and drops by --s-2, in --d-2. Fade only under reduced motion. */
export function exitDrop(node: Element): {
	duration: number;
	easing: (t: number) => number;
	css: (t: number, u: number) => string;
} {
	const reduced = prefersReducedMotion();
	// A replacement is already on screen (keyed toast): leave at once instead of stacking two.
	const group = node.getAttribute('data-exit-group');
	const replaced =
		!!group &&
		Array.from(document.querySelectorAll(`[data-exit-group="${group}"]`)).some(
			(el) => el !== node && !el.hasAttribute('inert')
		);
	return {
		duration: replaced ? 0 : durationToken('--d-2', 120),
		easing: easeOut,
		css: (t, u) =>
			reduced ? `opacity:${t}` : `opacity:${t};transform:translateY(calc(var(--s-2) * ${u}))`
	};
}

/** Sheet exit: slides down by its own height in --d-3 (--e-inout). Fade only under reduced motion. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Svelte transition signature
export function exitSheet(_node: Element): {
	duration: number;
	easing: (t: number) => number;
	css: (t: number, u: number) => string;
} {
	const reduced = prefersReducedMotion();
	return {
		duration: reduced ? durationToken('--d-2', 120) : durationToken('--d-3', 200),
		easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
		css: (t, u) => (reduced ? `opacity:${t}` : `transform:translateY(${u * 100}%)`)
	};
}

/** Scrim exit: fades in --d-3 (--d-2 under reduced motion). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Svelte transition signature
export function exitScrim(_node: Element): { duration: number; css: (t: number) => string } {
	const reduced = prefersReducedMotion();
	return {
		duration: durationToken(reduced ? '--d-2' : '--d-3', reduced ? 120 : 200),
		css: (t) => `opacity:${t}`
	};
}

export type CelebrateKind = 'set' | 'record';

/** `settle: 'upright'` lands at scale 1 and 0deg (a message); default 'tilted' keeps the stamp's -4deg. */
export interface CelebrateOptions {
	kind?: CelebrateKind;
	settle?: 'tilted' | 'upright';
}

export interface Celebration {
	/** Resolves when the stamp has landed (animationend, or the duration token as a fallback). */
	finished: Promise<void>;
	/** Plays again, possibly as another kind (Svelte action update). */
	update(kind?: CelebrateKind | CelebrateOptions): void;
	/** Removes the classes and the ripple; restores the node's inline position. */
	destroy(): void;
}

const CELEBRATE_CLASSES = ['m-celebrate', 'm-celebrate-record', 'm-celebrate-upright'];

/**
 * Festive moment of vision v4 §6 on any element (a check, "Série enregistrée", a RECORD stamp):
 * - 'set': stamp from scale 1.8 and -8deg onto 1 and -4deg, --d-stamp (280 ms);
 * - 'record': the same gesture in --d-ripple (360 ms) plus a red ring growing around the node.
 * The node keeps its landed pose (-4deg) afterwards. Under reduced motion: a --d-2 fade, no ring.
 * Visual only: pair it with the feedback layer (haptics and sound 'validate' / 'record').
 * Call it imperatively (`celebrate(el, 'record')`) or as an action (`use:celebrate={'set'}`).
 * Pass `{ kind, settle: 'upright' }` for text that must end straight (the undo banner message).
 */
export function celebrate(
	node: HTMLElement,
	arg: CelebrateKind | CelebrateOptions = 'set'
): Celebration {
	const norm = (a: CelebrateKind | CelebrateOptions) =>
		typeof a === 'string'
			? { kind: a, upright: false }
			: { kind: a.kind ?? 'set', upright: a.settle === 'upright' };
	let { kind, upright } = norm(arg);
	let ripple: HTMLElement | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const inlinePosition = node.style.position;
	let resolveDone: () => void = () => {};
	let finished: Promise<void> = Promise.resolve();

	function clearRipple() {
		ripple?.remove();
		ripple = null;
	}

	function play(k: CelebrateKind) {
		clearTimeout(timer);
		resolveDone();
		clearRipple();
		node.classList.remove(...CELEBRATE_CLASSES);
		void node.offsetWidth; // restart the CSS animation
		node.classList.add('m-celebrate');
		if (upright) node.classList.add('m-celebrate-upright');
		if (k === 'record') {
			node.classList.add('m-celebrate-record');
			if (!prefersReducedMotion()) {
				if (getComputedStyle(node).position === 'static') node.style.position = 'relative';
				ripple = document.createElement('span');
				ripple.className = 'm-ripple m-ripple-pr m-celebrate-ripple';
				ripple.setAttribute('aria-hidden', 'true');
				node.append(ripple);
			}
		}
		const ms = prefersReducedMotion()
			? durationToken('--d-2', 120)
			: durationToken(k === 'record' ? '--d-ripple' : '--d-stamp', k === 'record' ? 360 : 280);
		finished = new Promise<void>((resolve) => {
			const done = () => {
				node.removeEventListener('animationend', onEnd);
				clearTimeout(timer);
				clearRipple();
				resolve();
			};
			const onEnd = (e: AnimationEvent) => {
				if (e.target === node) done();
			};
			resolveDone = done;
			node.addEventListener('animationend', onEnd);
			// The ring outlives the stamp by nothing; the timer covers a missing animationend.
			timer = setTimeout(done, ms + 50);
		});
		api.finished = finished;
	}

	const api: Celebration = {
		finished,
		update: (k = kind) => {
			({ kind, upright } = typeof k === 'string' ? { kind: k, upright } : norm(k));
			play(kind);
		},
		destroy: () => {
			resolveDone();
			node.classList.remove(...CELEBRATE_CLASSES);
			node.style.position = inlinePosition;
		}
	};
	play(kind);
	return api;
}

/**
 * Svelte action: `celebrate` that waits for the running view transition to finish, so the stamp
 * never plays under a phase morph. The node stays invisible until then.
 */
export function celebrateWhenSettled(
	node: HTMLElement,
	arg: CelebrateKind | CelebrateOptions = 'set'
): { update(a?: CelebrateKind | CelebrateOptions): void; destroy(): void } {
	let c: Celebration | null = null;
	let dead = false;
	let last = arg;
	if (isViewTransitionActive()) node.style.opacity = '0';
	void transitionSettled().then(() => {
		if (dead) return;
		node.style.removeProperty('opacity');
		c = celebrate(node, last);
	});
	return {
		update: (a = last) => {
			last = a;
			c?.update(a);
		},
		destroy: () => {
			dead = true;
			c?.destroy();
		}
	};
}
