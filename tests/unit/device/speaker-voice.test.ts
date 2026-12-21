import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSpeaker, pickFrenchVoice } from '../../../src/lib/device/speaker';

const v = (lang: string, localService: boolean, name = lang) =>
	({ lang, localService, name }) as SpeechSynthesisVoice;

afterEach(() => vi.unstubAllGlobals());

describe('pickFrenchVoice', () => {
	it('prefers a local fr-FR voice', () => {
		const local = v('fr-FR', true, 'local');
		expect(pickFrenchVoice([v('en-US', true), v('fr-FR', false), local, v('fr-CA', true)])).toBe(
			local
		);
	});
	it('then any fr-FR, then any fr*', () => {
		const remote = v('fr-FR', false, 'remote');
		expect(pickFrenchVoice([v('fr-CA', true), remote])).toBe(remote);
		const ca = v('fr_CA', true);
		expect(pickFrenchVoice([v('en-US', true), ca])).toBe(ca);
	});
	it('returns null without French', () => {
		expect(pickFrenchVoice([v('en-US', true)])).toBeNull();
		expect(pickFrenchVoice([])).toBeNull();
	});
});

describe('speaker voice and cancel', () => {
	it('picks again on voiceschanged and cancels on demand', () => {
		let voices: SpeechSynthesisVoice[] = [];
		let changed = () => {};
		const spoken: { voice?: unknown; onend?: () => void }[] = [];
		const cancel = vi.fn(() => spoken.at(-1)?.onend?.());
		vi.stubGlobal(
			'SpeechSynthesisUtterance',
			class {
				voice: unknown = null;
				onend?: () => void;
				constructor(public text: string) {}
			}
		);
		vi.stubGlobal('speechSynthesis', {
			getVoices: () => voices,
			addEventListener: (_: string, cb: () => void) => (changed = cb),
			speak: (u: { voice?: unknown; onend?: () => void }) => spoken.push(u),
			cancel
		});
		const s = createSpeaker();
		s.cancel();
		expect(cancel).not.toHaveBeenCalled();
		voices = [v('fr-FR', true, 'late')];
		changed();
		void s.say('Bonjour');
		expect((spoken[0].voice as SpeechSynthesisVoice).name).toBe('late');
		expect(s.speaking).toBe(true);
		s.cancel();
		expect(cancel).toHaveBeenCalledOnce();
		expect(s.speaking).toBe(false);
	});
});

describe('speaker keepMic', () => {
	it('an utterance with the mic kept open is busy but does not count as speaking', () => {
		const spoken: { onend?: () => void }[] = [];
		vi.stubGlobal(
			'SpeechSynthesisUtterance',
			class {
				voice: unknown = null;
				onend?: () => void;
				constructor(public text: string) {}
			}
		);
		vi.stubGlobal('speechSynthesis', {
			getVoices: () => [],
			addEventListener: () => {},
			speak: (u: { onend?: () => void }) => spoken.push(u),
			cancel: () => {}
		});
		const s = createSpeaker();
		const changes: boolean[] = [];
		s.onSpeakingChange((x) => changes.push(x));
		void s.say('Moitié', { keepMic: true });
		expect(s.busy).toBe(true);
		expect(s.speaking).toBe(false);
		spoken[0].onend?.();
		expect(s.busy).toBe(false);
		void s.say('Dix secondes');
		expect(s.speaking).toBe(true);
		spoken[1].onend?.();
		expect(changes).toEqual([true, false]);
	});
});
