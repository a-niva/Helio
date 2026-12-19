import type { VoiceEngine, VoiceEngineErrorCode } from '$lib/domain/voice';
import type { VoiceEngineHandlersL5 as VoiceEngineHandlers } from '$lib/domain/ext-l5';
import type { Model, KaldiRecognizer } from 'vosk-browser';
import type { ModelManager } from '../model';
import type { LevelProvider } from './types';

const WORKLET_SOURCE = `
class HelioCapture extends AudioWorkletProcessor {
	constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
	process(inputs) {
		const ch = inputs[0] && inputs[0][0];
		if (!ch) return true;
		for (let i = 0; i < ch.length; i++) {
			this.buf[this.n++] = ch[i];
			if (this.n === this.buf.length) {
				let s = 0;
				for (let j = 0; j < this.n; j++) s += this.buf[j] * this.buf[j];
				this.port.postMessage({ data: this.buf, rms: Math.sqrt(s / this.n) }, [this.buf.buffer]);
				this.buf = new Float32Array(1024);
				this.n = 0;
			}
		}
		return true;
	}
}
registerProcessor('helio-capture', HelioCapture);
`;

const SAMPLE_RATE = 16000;
/** A crashed Vosk worker never answers: give up instead of hanging the screen. */
export const MODEL_LOAD_TIMEOUT_MS = 60_000;

export interface VoskEngineOptions {
	models: Pick<ModelManager, 'getObjectUrl' | 'url'>;
	/** Override for tests. */
	loadVosk?: () => Promise<typeof import('vosk-browser')>;
}

let sharedModel: { key: string; promise: Promise<Model> } | null = null;

export function mapMediaError(e: unknown): VoiceEngineErrorCode {
	const name = (e as { name?: string })?.name;
	if (name === 'NotAllowedError' || name === 'SecurityError') return 'not_allowed';
	if (name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError')
		return 'audio_capture';
	if (name === 'AbortError') return 'aborted';
	return 'unknown';
}

/** Vosk (WebAssembly) with a closed grammar, continuous microphone stream, no restart. */
export class VoskEngine implements VoiceEngine, LevelProvider {
	readonly id = 'vosk' as const;
	private level = 0;
	private session = 0;
	private cleanup: (() => void) | null = null;

	constructor(private readonly opts: VoskEngineOptions) {}

	getLevel() {
		return this.level;
	}

	async isReady() {
		return (
			typeof WebAssembly !== 'undefined' &&
			typeof AudioContext !== 'undefined' &&
			(await this.opts.models.getObjectUrl()) !== null
		);
	}

	async start(vocabulary: readonly string[], h: VoiceEngineHandlers) {
		this.stop();
		const id = ++this.session;
		const alive = () => id === this.session;
		const fail = (code: VoiceEngineErrorCode, detail?: string) => {
			if (alive()) h.onError(code, detail);
		};

		if (typeof WebAssembly === 'undefined' || typeof AudioContext === 'undefined') {
			return fail('unsupported');
		}
		let model: Model;
		try {
			model = await this.loadModel();
		} catch (e) {
			const missing = e instanceof Error && e.message === 'model_missing';
			return fail(missing ? 'model_missing' : 'model_load_failed', String(e));
		}
		if (!alive()) return;

		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					channelCount: 1,
					echoCancellation: true,
					noiseSuppression: true,
					autoGainControl: true
				}
			});
		} catch (e) {
			return fail(mapMediaError(e), String(e));
		}
		if (!alive()) {
			stream.getTracks().forEach((t) => t.stop());
			return;
		}

		let ctx: AudioContext;
		let recognizer: KaldiRecognizer;
		try {
			try {
				ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
			} catch {
				ctx = new AudioContext();
			}
			const rate = ctx.sampleRate;
			recognizer = new model.KaldiRecognizer(rate, JSON.stringify(vocabulary));
			// Observation only: the confidence of each word goes to the journal.
			try {
				recognizer.setWords(true);
			} catch {
				/* older build: no word results */
			}
			let hadPartial = false;
			recognizer.on('partialresult', (m) => {
				if (!alive() || m.event !== 'partialresult') return;
				const text = clean(m.result.partial);
				if (text) {
					hadPartial = true;
					h.onPartial(text);
				}
			});
			recognizer.on('result', (m) => {
				if (!alive() || m.event !== 'result') return;
				const text = clean(m.result.text);
				const words = (m.result.result ?? [])
					.filter((w) => w.word !== '[unk]')
					.map((w) => ({ word: w.word, conf: w.conf }));
				if (words.length) h.onWords?.(words);
				if (text || hadPartial) h.onFinal(text);
				hadPartial = false;
			});
			recognizer.on('error', (m) => {
				if (alive() && m.event === 'error') h.onError('unknown', m.error);
			});

			const source = ctx.createMediaStreamSource(stream);
			const feed = (data: Float32Array, rms: number) => {
				this.level = Math.min(1, rms * 6);
				try {
					recognizer.acceptWaveformFloat(data, rate);
				} catch (e) {
					fail('unknown', String(e));
				}
			};
			let node: AudioNode;
			if (ctx.audioWorklet && typeof Blob !== 'undefined') {
				const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'text/javascript' }));
				try {
					await ctx.audioWorklet.addModule(url);
				} finally {
					URL.revokeObjectURL(url);
				}
				const w = new AudioWorkletNode(ctx, 'helio-capture', {
					numberOfInputs: 1,
					numberOfOutputs: 0
				});
				w.port.onmessage = (ev) => feed(ev.data.data, ev.data.rms);
				source.connect(w);
				node = w;
			} else {
				const sp = ctx.createScriptProcessor(4096, 1, 1);
				sp.onaudioprocess = (ev) => {
					const d = ev.inputBuffer.getChannelData(0);
					let s = 0;
					for (let i = 0; i < d.length; i++) s += d[i] * d[i];
					feed(new Float32Array(d), Math.sqrt(s / d.length));
				};
				const mute = ctx.createGain();
				mute.gain.value = 0;
				source.connect(sp);
				sp.connect(mute);
				mute.connect(ctx.destination);
				node = sp;
			}
			this.cleanup = () => {
				try {
					source.disconnect();
					node.disconnect();
				} catch {
					/* already disconnected */
				}
				stream.getTracks().forEach((t) => t.stop());
				try {
					recognizer.remove();
				} catch {
					/* model already terminated */
				}
				void ctx.close().catch(() => {});
				this.level = 0;
			};
			if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
			h.onListening(true);
		} catch (e) {
			stream.getTracks().forEach((t) => t.stop());
			fail('unknown', String(e));
		}
	}

	stop() {
		this.session++;
		this.cleanup?.();
		this.cleanup = null;
	}

	private async loadModel(): Promise<Model> {
		const url = await this.opts.models.getObjectUrl();
		if (!url) throw new Error('model_missing');
		if (sharedModel?.key === url) return sharedModel.promise;
		const vosk = await (this.opts.loadVosk ?? (() => import('vosk-browser')))();
		const promise = new Promise<Model>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error('model_timeout')), MODEL_LOAD_TIMEOUT_MS);
			vosk.createModel(url, -2).then(
				(m) => {
					clearTimeout(timer);
					resolve(m);
				},
				(err) => {
					clearTimeout(timer);
					reject(err);
				}
			);
		});
		sharedModel = { key: url, promise };
		promise.catch(() => {
			if (sharedModel?.promise === promise) sharedModel = null;
		});
		return promise;
	}
}

function clean(s: string | undefined): string {
	return (s ?? '')
		.replace(/\[unk\]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}
