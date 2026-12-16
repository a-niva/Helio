import type { HapticPattern, Haptics } from '../domain/device';

/** Patterns added by the v3 haptic language (M-15), on top of the domain ones. */
export type ExtendedHapticPattern =
	HapticPattern | 'stepper' | 'slider' | 'hold_end' | 'refused' | 'cancel';

export interface ToggleableHaptics extends Haptics {
	enabled: boolean;
	pulse(p: ExtendedHapticPattern): void;
}

export const HAPTIC_PATTERNS: Record<ExtendedHapticPattern, number | number[]> = {
	tap: 10,
	validate: 20,
	rest_end: [60, 80, 60],
	record: [40, 40, 80, 40, 120],
	stepper: 8,
	slider: 8,
	hold_end: 20,
	refused: [30, 40, 30],
	cancel: 10
};

/** Minimum gap between two stepper pulses (including press-and-hold repeats). */
export const STEPPER_MIN_INTERVAL_MS = 80;

let current: ToggleableHaptics | undefined;
let standalone: ToggleableHaptics | undefined;

/** Pulses on the haptics of the running session (kept in line with the Vibrations setting). */
export function pulseCurrent(p: ExtendedHapticPattern): void {
	current?.pulse(p);
}

/** Pulses outside a session; the caller passes the Vibrations setting. */
export function pulseWith(enabled: boolean, p: ExtendedHapticPattern): void {
	standalone ??= createHaptics({ register: false });
	standalone.enabled = enabled;
	standalone.pulse(p);
}

export function createHaptics(
	opts: { enabled?: boolean; now?: () => number; register?: boolean } = {}
): ToggleableHaptics {
	const now =
		opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
	let lastStepper = -Infinity;
	const h: ToggleableHaptics = {
		enabled: opts.enabled ?? true,
		pulse(p) {
			if (!h.enabled) return;
			if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
			if (p === 'stepper') {
				const t = now();
				if (t - lastStepper < STEPPER_MIN_INTERVAL_MS) return;
				lastStepper = t;
			}
			try {
				navigator.vibrate(HAPTIC_PATTERNS[p]);
			} catch {
				// ignored
			}
		}
	};
	if (opts.register ?? true) current = h;
	return h;
}
