import type { Speaker } from '../domain/device';

/** Best French voice: local `fr-FR`, else any `fr-FR`, else any `fr*`, else null. */
export function pickFrenchVoice(
	voices: readonly SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
	const lang = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-');
	return (
		voices.find((v) => lang(v) === 'fr-fr' && v.localService) ??
		voices.find((v) => lang(v) === 'fr-fr') ??
		voices.find((v) => lang(v).startsWith('fr')) ??
		null
	);
}

export interface SayOptions {
	/**
	 * Leave the mic listening: the utterance does not count as `speaking`, which the voice
	 * controller uses to ignore what it hears. Only for words that cannot be taken for a command.
	 */
	keepMic?: boolean;
}

export interface ObservableSpeaker extends Speaker {
	say(text: string, opts?: SayOptions): Promise<void>;
	/** Something is being said, mic kept open or not: never start a cue over it. */
	readonly busy: boolean;
	/** Text of the last announcement that muted the mic (to tell the app's voice from the user's). */
	readonly lastText: string;
	/** Stops the announcement in progress (a tap anywhere). */
	cancel(): void;
	/** Returns an unsubscribe function. Fires on every change of `speaking`. */
	onSpeakingChange(cb: (speaking: boolean) => void): () => void;
}

export function createSpeaker(opts: { rate?: number } = {}): ObservableSpeaker {
	let speaking = false;
	let active = 0;
	let busy = 0;
	let lastText = '';
	const subs = new Set<(s: boolean) => void>();
	const supported = () =>
		typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

	function setSpeaking(s: boolean) {
		if (s === speaking) return;
		speaking = s;
		for (const cb of [...subs]) cb(s);
	}

	// Voices load late on some engines: pick again when the list changes.
	let voice: SpeechSynthesisVoice | null = null;
	const refreshVoice = () => {
		if (typeof speechSynthesis === 'undefined') return;
		voice = pickFrenchVoice(speechSynthesis.getVoices());
	};
	refreshVoice();
	try {
		speechSynthesis?.addEventListener?.('voiceschanged', refreshVoice);
	} catch {
		/* no speechSynthesis */
	}

	return {
		cancel() {
			if (busy === 0) return;
			try {
				speechSynthesis.cancel();
			} catch {
				/* nothing to cancel */
			}
		},
		get speaking() {
			return speaking;
		},
		get busy() {
			return busy > 0;
		},
		get lastText() {
			return lastText;
		},
		onSpeakingChange(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		say(text, sayOpts = {}) {
			const muting = !sayOpts.keepMic;
			if (muting) lastText = text;
			if (!supported() || !text) return Promise.resolve();
			return new Promise<void>((resolve) => {
				const u = new SpeechSynthesisUtterance(text);
				u.lang = 'fr-FR';
				u.rate = opts.rate ?? 1.1;
				if (!voice) refreshVoice();
				if (voice) u.voice = voice;
				let done = false;
				const finish = () => {
					if (done) return;
					done = true;
					clearTimeout(guard);
					busy = Math.max(0, busy - 1);
					if (muting) {
						active--;
						if (active <= 0) {
							active = 0;
							setSpeaking(false);
						}
					}
					resolve();
				};
				// Some engines never fire onend; do not block the caller forever.
				const guard = setTimeout(finish, 3000 + text.length * 120);
				u.onend = finish;
				u.onerror = finish;
				// Silent under automation (e2e): same events and timing, no sound in the room
				if (typeof navigator !== 'undefined' && navigator.webdriver) u.volume = 0;
				busy++;
				if (muting) {
					active++;
					setSpeaking(true);
				}
				try {
					speechSynthesis.speak(u);
				} catch {
					finish();
				}
			});
		}
	};
}
