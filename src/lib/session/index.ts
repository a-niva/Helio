import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { coachEngine } from '$lib/coach';
import { currentEquipment, currentSettings } from '$lib/db';
import { browserWakeLock, createHaptics, createSoundPlayer } from '$lib/device';
import { createSessionController, type SessionController } from './controller.svelte';
import { detached } from './detached.svelte';

export * from './controller.svelte';
export { applyAdjustments, type AdjustFn } from './adjust';
export { buildDemoPlan, type DemoOptions } from './demo-plan';
export * from './format';
export { loadingAdvice, plateBreakdown, type LoadingAdvice } from './loading';
export { summarize, type SessionSummary } from './summary';

let instance: SessionController | undefined;

/** The one controller of the app (browser only), shared by all /seance routes. */
export function getSessionController(): SessionController {
	instance ??= detached(() =>
		createSessionController({
			// In-session corrections of the coach (L10): pure, recomputed from the journal.
			adjust: (events, sessionId, setEventId) =>
				coachEngine.adjustAfterSet(
					{
						now: Date.now(),
						events,
						catalog: EXERCISES,
						equipment: currentEquipment(events) ?? EXAMPLE_EQUIPMENT,
						settings: currentSettings(events)
					},
					sessionId,
					setEventId
				),
			device: {
				sounds: createSoundPlayer(),
				haptics: createHaptics(),
				wakeLock: browserWakeLock()
			}
		})
	);
	return instance;
}
export * from './view';
export * from './header';
