import type { Settings, VoiceEngine } from '$lib/domain';
import { FakeEngine, exposeFakeVoice, selectEngine, type ModelManager } from '$lib/voice';

/** E2E runs set `window.__HELIO_E2E__` before load: the voice test then listens to the fake engine. */
export function e2eVoice(): boolean {
	return (globalThis as unknown as Record<string, unknown>).__HELIO_E2E__ === true;
}

/** Picks the engine of the voice test; null when no engine can listen here. */
export async function buildTestEngine(
	preferred: Settings['voice']['engine'],
	models: ModelManager
): Promise<VoiceEngine | null> {
	if (e2eVoice()) {
		const fake = new FakeEngine();
		exposeFakeVoice(fake);
		return fake;
	}
	return selectEngine(preferred, { models });
}
