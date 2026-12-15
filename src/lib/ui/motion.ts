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
