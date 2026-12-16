/** Motion helpers (AUDIT-UX.md 1.7). Durations and easings live in tokens.css (--d-*, --e-*). */

/** view-transition-name values shared across session phases. */
export const VT_NAMES = {
	counter: 'counter',
	exerciseTitle: 'exercise-title',
	timer: 'timer',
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

/**
 * Runs a DOM-changing function inside a view transition (Chrome Android >= 111) so shared
 * elements morph in place. Falls back to a plain call. Under reduced motion the CSS in
 * motion.css turns the morph into a cross-fade. Never throws because of the transition.
 */
export function withTransition(update: () => void | Promise<void>): Promise<void> {
	const doc = typeof document === 'undefined' ? undefined : document;
	if (!doc || typeof doc.startViewTransition !== 'function') {
		return Promise.resolve(update());
	}
	try {
		const t = doc.startViewTransition(update);
		return t.updateCallbackDone.catch(() => undefined);
	} catch {
		return Promise.resolve(update());
	}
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
