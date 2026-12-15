import type { Settings } from '$lib/domain/settings';
import type { VoiceEngine, VoiceEngineId } from '$lib/domain/voice';
import type { ModelManager } from '../model';
import { VoskEngine } from './vosk';
import { WebSpeechEngine } from './webspeech';

export interface Availability {
	voskReady: boolean;
	webSpeech: boolean;
}

/** Pure choice: preferred engine if usable, else the other one, else none. */
export function chooseEngine(
	preferred: Settings['voice']['engine'],
	a: Availability
): Exclude<VoiceEngineId, 'fake'> | null {
	const order: Exclude<VoiceEngineId, 'fake'>[] =
		preferred === 'webspeech' ? ['webspeech', 'vosk'] : ['vosk', 'webspeech'];
	for (const id of order) {
		if (id === 'vosk' && a.voskReady) return id;
		if (id === 'webspeech' && a.webSpeech) return id;
	}
	return null;
}

export interface SelectDeps {
	models: ModelManager;
	vosk?: VoskEngine;
	webspeech?: WebSpeechEngine;
}

/** Picks and builds the engine to use now; null = voice unavailable. */
export async function selectEngine(
	preferred: Settings['voice']['engine'],
	deps: SelectDeps
): Promise<VoiceEngine | null> {
	const vosk = deps.vosk ?? new VoskEngine({ models: deps.models });
	const webspeech = deps.webspeech ?? new WebSpeechEngine();
	const id = chooseEngine(preferred, {
		voskReady: await vosk.isReady(),
		webSpeech: await webspeech.isReady()
	});
	return id === 'vosk' ? vosk : id === 'webspeech' ? webspeech : null;
}
