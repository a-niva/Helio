import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_LOAD_TIMEOUT_MS, VoskEngine } from '$lib/voice/engines/vosk';

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('AudioContext', class {});
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('VoskEngine', () => {
	it('reports model_load_failed when the model never loads (worker crashed, e.g. CSP)', async () => {
		const errors: string[] = [];
		const e = new VoskEngine({
			models: { getObjectUrl: async () => 'blob:model', url: '/models/x.tar.gz' },
			loadVosk: async () =>
				({ createModel: () => new Promise(() => {}) }) as unknown as typeof import('vosk-browser')
		});
		const started = e.start([], {
			onPartial: () => {},
			onFinal: () => {},
			onListening: () => {},
			onError: (c) => errors.push(c)
		});
		await vi.advanceTimersByTimeAsync(MODEL_LOAD_TIMEOUT_MS + 1);
		await started;
		expect(errors).toEqual(['model_load_failed']);
	});
});
