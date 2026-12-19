import type { VoiceEngine, VoiceEngineErrorCode, VoiceEngineHandlers } from '$lib/domain/voice';

/** Minimal shape of the browser SpeechRecognition API. */
export interface SpeechRecognitionLike {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	maxAlternatives: number;
	onstart: (() => void) | null;
	onend: (() => void) | null;
	onresult: ((e: SpeechResultEventLike) => void) | null;
	onerror: ((e: { error: string }) => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
}
export interface SpeechResultEventLike {
	resultIndex: number;
	results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export interface WebSpeechOptions {
	ctor?: SpeechRecognitionCtor | null;
	restartDelayMs?: number;
	networkRetryMs?: number;
}

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
	const g = globalThis as unknown as {
		SpeechRecognition?: SpeechRecognitionCtor;
		webkitSpeechRecognition?: SpeechRecognitionCtor;
	};
	return g.SpeechRecognition ?? g.webkitSpeechRecognition ?? null;
}

/** Web Speech fallback: one continuous listen, restarted after `onend` while active. */
export class WebSpeechEngine implements VoiceEngine {
	readonly id = 'webspeech' as const;
	private active = false;
	private rec: SpeechRecognitionLike | null = null;
	private timer: ReturnType<typeof setTimeout> | null = null;
	private handlers: VoiceEngineHandlers | null = null;

	constructor(private readonly opts: WebSpeechOptions = {}) {}

	private ctor() {
		return this.opts.ctor === undefined ? getSpeechRecognitionCtor() : this.opts.ctor;
	}

	async isReady() {
		return this.ctor() !== null;
	}

	async start(_vocabulary: readonly string[], h: VoiceEngineHandlers) {
		this.stop();
		const Ctor = this.ctor();
		if (!Ctor) {
			h.onError('unsupported');
			return;
		}
		this.handlers = h;
		this.active = true;
		this.listen(Ctor);
	}

	private listen(Ctor: SpeechRecognitionCtor) {
		const h = this.handlers;
		if (!this.active || !h) return;
		const rec = new Ctor();
		this.rec = rec;
		rec.lang = 'fr-FR';
		// Continuous: Android plays a beep at every (re)start, so keep one listen open as long as it lasts.
		rec.continuous = true;
		rec.interimResults = true;
		rec.maxAlternatives = 1;
		let retry = this.opts.restartDelayMs ?? 150;
		const own = () => this.rec === rec && this.active;
		rec.onstart = () => {
			if (own()) h.onListening(true);
		};
		rec.onresult = (e) => {
			if (!own()) return;
			let text = '';
			for (let i = e.resultIndex ?? 0; i < e.results.length; i++)
				text += e.results[i][0].transcript;
			text = text.trim();
			if (!text) return;
			if (e.results[e.results.length - 1].isFinal) h.onFinal(text);
			else h.onPartial(text);
		};
		rec.onerror = (e) => {
			if (!own()) return;
			const code = mapError(e.error);
			if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
				this.active = false;
				h.onError('not_allowed', e.error);
			} else if (e.error === 'network') {
				retry = this.opts.networkRetryMs ?? 3000;
				h.onError('network', e.error);
			} else if (code) {
				retry = this.opts.networkRetryMs ?? 3000;
				h.onError(code, e.error);
			}
		};
		rec.onend = () => {
			if (this.rec !== rec) return;
			h.onListening(false);
			if (!this.active) return;
			this.timer = setTimeout(() => {
				this.timer = null;
				this.listen(Ctor);
			}, retry);
		};
		try {
			rec.start();
		} catch {
			this.timer = setTimeout(() => this.listen(Ctor), this.opts.networkRetryMs ?? 3000);
		}
	}

	stop() {
		this.active = false;
		if (this.timer) clearTimeout(this.timer);
		this.timer = null;
		const rec = this.rec;
		this.rec = null;
		if (rec) {
			rec.onend = rec.onerror = rec.onresult = rec.onstart = null;
			try {
				rec.abort();
			} catch {
				/* already stopped */
			}
			this.handlers?.onListening(false);
		}
		this.handlers = null;
	}
}

function mapError(err: string): VoiceEngineErrorCode | null {
	switch (err) {
		case 'audio-capture':
			return 'audio_capture';
		case 'no-speech':
		case 'aborted':
			return null;
		case 'language-not-supported':
			return 'unsupported';
		default:
			return 'unknown';
	}
}
