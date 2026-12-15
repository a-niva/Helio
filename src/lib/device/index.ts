import type { Settings } from '../domain/settings';
import type { PostureSource, WakeLockControl } from '../domain/device';
import { browserPostureSource, createPostureDetector, type BrowserPostureSource } from './posture';
import { browserWakeLock } from './wakelock';
import { createSoundPlayer, type ToggleableSoundPlayer } from './sounds';
import { createHaptics, type ToggleableHaptics } from './haptics';
import { createSpeaker, type ObservableSpeaker } from './speaker';
import { requestPersistentStorage } from './storage';

export * from './posture';
export * from './wakelock';
export * from './sounds';
export * from './haptics';
export * from './speaker';
export * from './storage';

export interface Device {
	/** Null when posture detection is disabled; call start()/stop() around the session. */
	posture: BrowserPostureSource | null;
	wakeLock: WakeLockControl;
	sounds: ToggleableSoundPlayer;
	haptics: ToggleableHaptics;
	speaker: ObservableSpeaker;
	requestPersistentStorage: typeof requestPersistentStorage;
}

export type { PostureSource };

export function createDevice(settings: Settings): Device {
	return {
		posture: settings.session.autoPosture ? browserPostureSource(createPostureDetector()) : null,
		wakeLock: browserWakeLock(),
		sounds: createSoundPlayer({ enabled: settings.feedback.sounds }),
		haptics: createHaptics({ enabled: settings.feedback.haptics }),
		speaker: createSpeaker(),
		requestPersistentStorage
	};
}
