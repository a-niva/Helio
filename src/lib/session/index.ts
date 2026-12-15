import { browserWakeLock, createHaptics, createSoundPlayer } from '$lib/device';
import { createSessionController, type SessionController } from './controller.svelte';

export * from './controller.svelte';
export { buildDemoPlan, type DemoOptions } from './demo-plan';
export * from './format';
export { loadingAdvice, plateBreakdown, type LoadingAdvice } from './loading';
export { summarize, type SessionSummary } from './summary';

let instance: SessionController | undefined;

/** The one controller of the app (browser only), shared by all /seance routes. */
export function getSessionController(): SessionController {
	instance ??= createSessionController({
		device: {
			sounds: createSoundPlayer(),
			haptics: createHaptics(),
			wakeLock: browserWakeLock()
		}
	});
	return instance;
}
export * from './view';
