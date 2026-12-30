/* Where a tap on a notification leads (pure, used by the service worker). */

export const SHORT_ACTION = 'court';

export function clickTarget(
	action: string | undefined,
	url: string | undefined,
	scope: string
): string {
	if (action === SHORT_ACTION) return `${scope}aujourdhui?court=1`;
	return url ?? `${scope}aujourdhui`;
}

const trim = (path: string) => path.replace(/(.)\/+$/, '$1');

/** A sub-screen of the target counts as being on it; a query asked by the target must match. */
function isOn(clientUrl: string, target: string): boolean {
	const here = new URL(clientUrl);
	const there = new URL(target, here);
	const path = trim(here.pathname);
	const wanted = trim(there.pathname);
	if (there.search) return path === wanted && here.search === there.search;
	return path === wanted || path.startsWith(`${wanted}/`);
}

/**
 * The window to bring forward. Navigating reloads the page and loses what it holds in memory, so
 * a window already on the target is preferred and only focused.
 */
export function pickClient<T extends { url: string }>(
	clients: readonly T[],
	target: string
): { client: T; navigate: boolean } | null {
	const onTarget = clients.find((c) => isOn(c.url, target));
	if (onTarget) return { client: onTarget, navigate: false };
	return clients.length ? { client: clients[0], navigate: true } : null;
}
