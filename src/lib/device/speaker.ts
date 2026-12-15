import type { Speaker } from '../domain/device';

export interface ObservableSpeaker extends Speaker {
	/** Returns an unsubscribe function. Fires on every change of `speaking`. */
	onSpeakingChange(cb: (speaking: boolean) => void): () => void;
}

export function createSpeaker(opts: { rate?: number } = {}): ObservableSpeaker {
	let speaking = false;
	let active = 0;
	const subs = new Set<(s: boolean) => void>();
	const supported = () =>
		typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

	function setSpeaking(s: boolean) {
		if (s === speaking) return;
		speaking = s;
		for (const cb of [...subs]) cb(s);
	}

	return {
		get speaking() {
			return speaking;
		},
		onSpeakingChange(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		say(text) {
			if (!supported() || !text) return Promise.resolve();
			return new Promise<void>((resolve) => {
				const u = new SpeechSynthesisUtterance(text);
				u.lang = 'fr-FR';
				u.rate = opts.rate ?? 1.1;
				const voice = speechSynthesis
					.getVoices()
					.find((v) => v.lang.toLowerCase().startsWith('fr'));
				if (voice) u.voice = voice;
				let done = false;
				const finish = () => {
					if (done) return;
					done = true;
					clearTimeout(guard);
					active--;
					if (active <= 0) {
						active = 0;
						setSpeaking(false);
					}
					resolve();
				};
				// Some engines never fire onend; do not block the caller forever.
				const guard = setTimeout(finish, 3000 + text.length * 120);
				u.onend = finish;
				u.onerror = finish;
				active++;
				setSpeaking(true);
				try {
					speechSynthesis.speak(u);
				} catch {
					finish();
				}
			});
		}
	};
}
