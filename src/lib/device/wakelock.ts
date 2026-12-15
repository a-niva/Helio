import type { WakeLockControl } from '../domain/device';

export function browserWakeLock(): WakeLockControl {
	let sentinel: WakeLockSentinel | null = null;
	let wanted = false;

	const supported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

	async function request() {
		if (!supported() || sentinel) return;
		try {
			const s = await navigator.wakeLock.request('screen');
			if (!wanted) {
				await s.release().catch(() => {});
				return;
			}
			sentinel = s;
			s.addEventListener('release', () => {
				if (sentinel === s) sentinel = null;
			});
		} catch {
			sentinel = null;
		}
	}

	if (typeof document !== 'undefined') {
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible' && wanted && !sentinel) void request();
		});
	}

	return {
		async acquire() {
			wanted = true;
			await request();
		},
		async release() {
			wanted = false;
			const s = sentinel;
			sentinel = null;
			if (s) await s.release().catch(() => {});
		},
		get held() {
			return sentinel !== null;
		}
	};
}
