import type { WakeLockControl } from '../domain/device';

/** Delay before asking again when the system drops the lock while the page stays visible. */
export const WAKE_RETRY_MS = 1000;

export function browserWakeLock(): WakeLockControl {
	let sentinel: WakeLockSentinel | null = null;
	let wanted = false;
	let pending: Promise<void> | null = null;
	let retry: ReturnType<typeof setTimeout> | undefined;

	const supported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;
	const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible';

	function request(): Promise<void> {
		if (!supported() || sentinel || !wanted) return Promise.resolve();
		pending ??= (async () => {
			try {
				const s = await navigator.wakeLock.request('screen');
				if (!wanted) {
					await s.release().catch(() => {});
					return;
				}
				sentinel = s;
				s.addEventListener('release', () => {
					if (sentinel !== s) return;
					sentinel = null;
					// Android may drop the lock on its own (battery saver, system overlay): ask again
					// while the session is still on screen. Hidden pages wait for visibilitychange.
					if (wanted && visible()) {
						clearTimeout(retry);
						retry = setTimeout(() => void request(), WAKE_RETRY_MS);
					}
				});
			} catch {
				sentinel = null;
			} finally {
				pending = null;
			}
		})();
		return pending;
	}

	const regain = () => {
		if (wanted && !sentinel && visible()) void request();
	};
	if (typeof document !== 'undefined') document.addEventListener('visibilitychange', regain);
	if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
		window.addEventListener('focus', regain);
		window.addEventListener('pageshow', regain);
	}

	return {
		async acquire() {
			wanted = true;
			await request();
		},
		async release() {
			wanted = false;
			clearTimeout(retry);
			const s = sentinel;
			sentinel = null;
			if (s) await s.release().catch(() => {});
		},
		get held() {
			return sentinel !== null;
		}
	};
}
