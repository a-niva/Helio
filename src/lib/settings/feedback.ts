import { createHaptics, createSoundPlayer } from '$lib/device';
import type { Settings } from '$lib/domain';

let haptics: ReturnType<typeof createHaptics> | undefined;
let sounds: ReturnType<typeof createSoundPlayer> | undefined;

/** Haptic pulse for the steppers of these screens (M-15), honouring the Vibrations setting. */
export function pulseStepper(enabled: boolean): void {
	haptics ??= createHaptics({ register: false });
	haptics.enabled = enabled;
	haptics.pulse('stepper');
}

/** Plays a short sound at the chosen volume so the setting can be heard at once. */
export function previewVolume(volume: Settings['feedback']['volume']): void {
	sounds ??= createSoundPlayer({ register: false });
	sounds.enabled = true;
	sounds.volume = volume;
	sounds.play('set_done');
}
