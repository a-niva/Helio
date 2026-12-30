import { describe, expect, it } from 'vitest';
import { clearMic, micStatus, readMic, requestMic, writeMic } from '$lib/voice/mic';

function memory() {
	const data = new Map<string, string>();
	return {
		getItem: (k: string) => data.get(k) ?? null,
		setItem: (k: string, v: string) => void data.set(k, v),
		removeItem: (k: string) => void data.delete(k)
	};
}

describe('stored mic answer', () => {
	it('is unknown until answered, and can be asked again', () => {
		const s = memory();
		expect(readMic(s)).toBe('unknown');
		writeMic('later', s);
		expect(readMic(s)).toBe('later');
		writeMic('granted', s);
		expect(readMic(s)).toBe('granted');
		clearMic(s);
		expect(readMic(s)).toBe('unknown');
	});

	it('ignores a foreign value', () => {
		const s = memory();
		s.setItem('helio.mic', 'yes');
		expect(readMic(s)).toBe('unknown');
	});
});

describe('requestMic', () => {
	it('releases the stream once granted', async () => {
		let stopped = 0;
		const answer = await requestMic(async () => ({
			getTracks: () => [{ stop: () => void stopped++ }]
		}));
		expect(answer).toBe('granted');
		expect(stopped).toBe(1);
	});

	it('reports a refusal', async () => {
		expect(await requestMic(async () => Promise.reject(new Error('no')))).toBe('denied');
	});
});

describe('micStatus', () => {
	it('is on only when the app asked and the browser does not block', () => {
		expect(micStatus('granted', 'granted')).toBe('on');
		expect(micStatus('granted', null)).toBe('on');
		expect(micStatus('later', 'granted')).toBe('off');
		expect(micStatus('unknown', 'prompt')).toBe('off');
		expect(micStatus('denied', 'prompt')).toBe('off');
	});

	it('is blocked when the browser says so, or after a refusal it cannot check', () => {
		expect(micStatus('granted', 'denied')).toBe('blocked');
		expect(micStatus('later', 'denied')).toBe('blocked');
		expect(micStatus('denied', null)).toBe('blocked');
	});
});
