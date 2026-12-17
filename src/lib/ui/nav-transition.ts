/** Pure classification of a route change into a transition kind (L7). No DOM here. */

export type NavKind = 'tab' | 'push' | 'back' | 'enter';

const TAB_ROOTS = ['/aujourdhui', '/progres', '/plan'] as const;

export interface NavInput {
	/** Pathname left (null on the very first navigation). */
	from: string | null;
	/** Pathname reached. */
	to: string;
	/** SvelteKit navigation type: 'link' | 'goto' | 'popstate' | 'form' | 'enter' | 'leave'. */
	type: string;
	/** The navigation replaces the history entry (no animation). */
	replace?: boolean;
}

const strip = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

export function tabOf(path: string): (typeof TAB_ROOTS)[number] | null {
	const p = strip(path);
	return TAB_ROOTS.find((t) => p === t || p.startsWith(t + '/')) ?? null;
}

const inSession = (p: string) => p === '/seance' || p.startsWith('/seance/');

/** Returns the transition kind, or null when nothing should animate. */
export function classifyNav(i: NavInput): NavKind | null {
	if (i.from === null || i.type === 'enter' || i.type === 'leave') return null;
	const from = strip(i.from);
	const to = strip(i.to);
	if (from === to || i.replace) return null;
	const a = tabOf(from);
	const b = tabOf(to);
	// Tab roots only (a detail page under a tab is a push, not a tab switch).
	if (a && b && from === a && to === b) return 'tab';
	// Entering the session, or going from the session to its summary.
	if (to === '/seance' && !inSession(from)) return 'enter';
	if (from === '/seance' && to === '/seance/bilan') return 'enter';
	if (inSession(from) && inSession(to)) return null;
	return i.type === 'popstate' ? 'back' : 'push';
}

/** Route view transitions are skipped under automation unless forced (`localStorage helio.vt = '1'`). */
export function routeTransitionAllowed(i: { webdriver: boolean; forced: boolean }): boolean {
	return !i.webdriver || i.forced;
}
