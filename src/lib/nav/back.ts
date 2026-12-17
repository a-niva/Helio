import { afterNavigate, goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { asRoute } from '$lib/settings/nav';

const KEY = 'helio.navDepth';

let replaceNext = false;

export function readDepth(): number {
	try {
		const n = Number(sessionStorage.getItem(KEY));
		return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
	} catch {
		return 0;
	}
}

function writeDepth(n: number): void {
	try {
		sessionStorage.setItem(KEY, String(Math.max(0, n)));
	} catch {
		/* storage unavailable */
	}
}

/** Pure transition of the internal navigation depth. */
export function nextDepth(
	depth: number,
	type: string | null | undefined,
	delta = 0,
	replaced = false
): number {
	if (type === 'enter') return 0;
	if (type === 'popstate') return Math.max(0, depth + delta);
	if (type === 'link' || type === 'goto' || type === 'form') {
		return replaced ? depth : depth + 1;
	}
	return depth;
}

/** True while a `goReplace` navigation is in flight (no animation for it). */
export function isReplaceNavigation(): boolean {
	return replaceNext;
}

/** Call once from the root layout (component init). */
export function trackNavDepth(): void {
	afterNavigate((nav) => {
		const delta = (nav as { delta?: number }).delta ?? 0;
		writeDepth(nextDepth(readDepth(), nav.type, delta, replaceNext));
		replaceNext = false;
	});
}

/** Navigate without adding a history entry (depth unchanged). */
export function goReplace(path: string): Promise<void> {
	replaceNext = true;
	return goto(resolve(asRoute(path)), { replaceState: true });
}

/** Go back to where the user came from; fall back to `fallback` on a direct entry. */
export function goBack(fallback: string): void {
	if (readDepth() > 0) {
		history.back();
		return;
	}
	void goReplace(fallback);
}
