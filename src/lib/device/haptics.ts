import type { HapticPattern, Haptics } from '../domain/device';

export interface ToggleableHaptics extends Haptics {
	enabled: boolean;
}

export const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
	tap: 10,
	validate: 20,
	rest_end: [60, 80, 60],
	record: [30, 40, 30, 40, 120]
};

export function createHaptics(opts: { enabled?: boolean } = {}): ToggleableHaptics {
	const h: ToggleableHaptics = {
		enabled: opts.enabled ?? true,
		pulse(p) {
			if (!h.enabled) return;
			if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
			try {
				navigator.vibrate(HAPTIC_PATTERNS[p]);
			} catch {
				// ignored
			}
		}
	};
	return h;
}
