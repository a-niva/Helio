import type { Speaker } from '$lib/domain/device';
import type {
	PersonalMapping,
	VoiceEngine,
	VoiceEngineErrorCode,
	VoiceEngineId,
	VoiceIntent,
	VoiceLogEntry,
	VoicePhase
} from '$lib/domain/voice';
import type { VoiceEngineHandlersL5, VoiceLogEntryL5 } from '$lib/domain/ext-l5';
import { hasLevel } from './engines/types';
import { createVoiceLog, type VoiceLog } from './log';
import { createVoiceSession, type SetPhaseOptions } from './phases';
import { commandOver, vocabulary } from './lexicon';

export type UnavailableReason = 'offline' | 'denied' | 'unsupported';

/** Recognition measures for the voice test (S20, L7-02). */
export interface VoiceStats {
	/** Count steps reached by a standard number word. */
	recognized: number;
	/** Count steps reached in total (standard, filled in, or through a learned word). */
	total: number;
	medianLatencyMs: number | null;
	restarts: number;
	/** Homophones heard in place of the expected number, e.g. cette = 7. */
	learned: PersonalMapping[];
}

export type VoiceStatus = 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';

export interface SpeakerLike extends Speaker {
	onSpeakingChange?(cb: (speaking: boolean) => void): () => void;
	/** Last announcement that muted the mic. */
	readonly lastText?: string;
}

export interface IntentInfo {
	text: string;
	/** From the first provisional carrying new text (since the previous intent) to this intent. */
	latencyMs: number | null;
}

export interface VoiceControllerOptions {
	engine: VoiceEngine;
	speaker: SpeakerLike;
	now?: () => number;
	onIntent: (intent: VoiceIntent, info: IntentInfo) => void;
	/** A final utterance that produced neither a count nor an intent. */
	onUnrecognized?: (text: string) => void;
	/** A strong number heard out of sequence and ignored. */
	onRejected?: (n: number) => void;
	personal?: readonly PersonalMapping[];
	log?: VoiceLog;
	/** Pause after this long without speech outside a set. Default 3 min. */
	idlePauseMs?: number;
	/** Mute tail after the speaker stops. Default 300 ms. */
	muteTailMs?: number;
	tickMs?: number;
	/** Source of the `online` event. Default: the global scope. */
	onlineTarget?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

export const IDLE_PAUSE_MS = 3 * 60_000;
export const MUTE_TAIL_MS = 300;
const FLASH_MS = 700;
const KEYWORD_INTENTS = new Set<VoiceIntent['type']>([
	'validate',
	'undo',
	'reset_count',
	'skip_rest',
	'start_hold',
	'stop_hold',
	'cancel_hold'
]);

export interface VoiceController {
	readonly status: VoiceStatus;
	readonly lastHeard: string;
	readonly engineId: VoiceEngineId;
	/** Microphone level 0–1, 0 when the engine cannot tell. */
	readonly level: number;
	readonly phase: VoicePhase;
	readonly count: number;
	readonly paused: boolean;
	/** True while the engine restarts (page back in the foreground, back online). */
	readonly restarting: boolean;
	readonly error: VoiceEngineErrorCode | null;
	/** False while the engine cannot listen; `reason` says why (null when available). */
	readonly available: boolean;
	readonly reason: UnavailableReason | null;
	readonly stats: VoiceStats;
	readonly restarts: number;
	readonly latencies: readonly number[];
	readonly log: VoiceLog;
	readonly logEntries: readonly VoiceLogEntry[];
	start(): Promise<void>;
	stop(): void;
	resume(): Promise<void>;
	setPhase(phase: VoicePhase, opts?: SetPhaseOptions): void;
	/** Rest: opens or closes the « un » that starts the set (past zero, or the last 10 s). */
	setRestStart(open: boolean): void;
	/** Advances time-based logic; called by an internal interval, exposed for tests. */
	tick(): void;
	/** Restart the recognition measures (start of a voice test). */
	resetStats(): void;
	destroy(): void;
}

export function createVoiceController(opts: VoiceControllerOptions): VoiceController {
	const now = opts.now ?? (() => Date.now());
	const engine = opts.engine;
	const log = opts.log ?? createVoiceLog({ enabled: true });
	const idlePauseMs = opts.idlePauseMs ?? IDLE_PAUSE_MS;
	const muteTailMs = opts.muteTailMs ?? MUTE_TAIL_MS;
	const onlineTarget = () =>
		opts.onlineTarget ?? (typeof window === 'undefined' ? undefined : window);
	const session = createVoiceSession({ personal: opts.personal });

	let status = $state<VoiceStatus>('off');
	let lastHeard = $state('');
	let level = $state(0);
	let phase = $state<VoicePhase>('idle');
	let count = $state(0);
	let paused = $state(false);
	/** Rest start window open: the mic stays on, « un » may come at any time. */
	let restOpen = false;
	let error = $state<VoiceEngineErrorCode | null>(null);
	let restarts = $state(0);
	let restarting = $state(false);
	let reason = $state<UnavailableReason | null>(null);
	let stepsRecognized = $state(0);
	let stepsTotal = $state(0);
	let learned = $state.raw<PersonalMapping[]>([]);
	let latencies = $state.raw<number[]>([]);
	let logEntries = $state.raw(log.entries());

	let running = false;
	let listening = false;
	let everListened = false;
	let flashUntil = 0;
	let mutedUntil = 0;
	let speaking = false;
	let lastActivity = now();
	let utteranceStart: number | null = null;
	let notUnderstood = 0;
	let lastFedText = '';
	let timer: ReturnType<typeof setInterval> | null = null;
	let unsubSpeaker: (() => void) | null = null;
	let visibilityHandler: (() => void) | null = null;
	let onlineHandler: (() => void) | null = null;

	const unsubLog = log.subscribe((e) => (logEntries = e));

	function syncSession() {
		phase = session.getPhase();
		count = session.getCount();
	}

	function record(text: string, final: boolean, effect: string, latencyMs: number | null) {
		log.add({
			at: now(),
			engine: engine.id,
			final,
			text,
			phase: session.getPhase(),
			effect,
			latencyMs
		});
	}

	function muted(t: number) {
		return speaking || t < mutedUntil;
	}

	function handle(text: string, final: boolean) {
		const t = now();
		if (!running) return;
		// Over an announcement, a command still goes through (a « go » is never lost to the app's
		// voice); numbers and the rest are ignored, they may be the announcement itself.
		const command = muted(t) && text ? commandOver(text, opts.speaker.lastText ?? '') : null;
		if (command) text = command;
		else if (muted(t)) {
			if (final) {
				session.feed('', true, t);
				utteranceStart = null;
				record(text, true, 'ignored: speaking', null);
			}
			return;
		}
		if (text) {
			lastActivity = t;
			lastHeard = text;
			if (utteranceStart === null && text !== lastFedText) utteranceStart = t;
			lastFedText = text;
		}
		const r = session.feed(text, final, t);
		syncSession();
		let latency: number | null = null;
		let keyword = false;
		for (const c of r.counted) {
			stepsTotal += 1 + c.filled;
			if (c.weakWord === undefined) stepsRecognized++;
			else if (!learned.some((l) => l.word === c.weakWord))
				learned = [...learned, { word: c.weakWord, n: c.n }];
		}
		for (const n of r.rejected) opts.onRejected?.(n);
		for (const intent of r.intents) {
			latency = utteranceStart === null ? 0 : t - utteranceStart;
			latencies = [...latencies, latency];
			if (KEYWORD_INTENTS.has(intent.type)) keyword = true;
			opts.onIntent(intent, { text, latencyMs: latency });
		}
		if (final && text.trim() && !r.intents.length && !r.counted.length) {
			notUnderstood++;
			opts.onUnrecognized?.(text);
		}
		if (r.intents.length) utteranceStart = null;
		if (final) {
			utteranceStart = null;
			lastFedText = '';
		}
		if (text) {
			status = keyword ? 'keyword' : 'heard';
			flashUntil = t + FLASH_MS;
		}
		if (final || r.log.length)
			record(text, final, r.log.join('; ') || (final ? 'final' : ''), latency);
		if (r.summary) {
			const entry: VoiceLogEntryL5 = {
				at: t,
				engine: engine.id,
				final: true,
				text: '',
				phase: session.getPhase(),
				effect: 'set-summary',
				latencyMs: null,
				summary: { ...r.summary, notUnderstood, validatedAt: now() }
			};
			log.add(entry);
		}
	}

	function startEngine() {
		const handlers: VoiceEngineHandlersL5 = {
			onWords: (words) =>
				record(
					'',
					true,
					`conf: ${words.map((w) => `${w.word} ${w.conf.toFixed(2)}`).join(', ')}`,
					null
				),
			onPartial: (x) => handle(x, false),
			onFinal: (x) => handle(x, true),
			onListening: (on) => {
				if (!running) return;
				if (on && !listening && everListened) {
					restarts++;
					record('', false, `restart #${restarts}`, null);
				}
				listening = on;
				if (on) {
					everListened = true;
					error = null;
					reason = null;
					restarting = false;
					if (status === 'off' || status === 'unavailable') status = 'listening';
				}
			},
			onError: (code, detail) => {
				if (!running) return;
				error = code;
				restarting = false;
				if (code === 'network') reason = 'offline';
				else if (code === 'not_allowed') reason = 'denied';
				else if (code !== 'aborted') reason = 'unsupported';
				record(detail ?? '', true, `error: ${code}`, null);
				// Web Speech retries by itself after network/capture errors; the rest is fatal.
				if (code !== 'network' && code !== 'aborted') {
					running = false;
					status = 'unavailable';
					engine.stop();
				} else status = 'unavailable';
			}
		};
		return engine.start(vocabulary(opts.personal), handlers);
	}

	/** Back online: listen again without any sound or prompt. */
	function onOnline() {
		if (!running || paused || reason !== 'offline') return;
		record('', false, 'online: listening again', null);
		error = null;
		reason = null;
		everListened = false;
		restart();
	}

	/** Engine restart: `restarting` tells the indicator the mic is not listening meanwhile. */
	function restart() {
		restarting = true;
		engine.stop();
		void startEngine().finally(() => (restarting = false));
	}

	function onVisibility() {
		if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
		if (!running || paused) return;
		restart();
	}

	function tick() {
		const t = now();
		session.tick(t);
		syncSession();
		if (hasLevel(engine)) level = engine.getLevel();
		if ((status === 'heard' || status === 'keyword') && t >= flashUntil) status = 'listening';
		if (
			running &&
			!paused &&
			session.getPhase() !== 'set' &&
			session.getPhase() !== 'rest' &&
			session.getPhase() !== 'correction' &&
			session.getPhase() !== 'hold_ready' &&
			!restOpen &&
			t - lastActivity >= idlePauseMs
		) {
			paused = true;
			engine.stop();
			listening = false;
			everListened = false;
			status = 'off';
			record('', false, 'paused: no speech for 3 min', null);
		}
	}

	return {
		get status() {
			return status;
		},
		get lastHeard() {
			return lastHeard;
		},
		get engineId() {
			return engine.id;
		},
		get level() {
			return level;
		},
		get phase() {
			return phase;
		},
		get count() {
			return count;
		},
		get paused() {
			return paused;
		},
		get restarting() {
			return restarting;
		},
		get error() {
			return error;
		},
		get available() {
			return reason === null;
		},
		get reason() {
			return reason;
		},
		get stats() {
			const sorted = [...latencies].sort((a, b) => a - b);
			const mid = sorted.length >> 1;
			const median =
				sorted.length === 0
					? null
					: sorted.length % 2
						? sorted[mid]
						: Math.round((sorted[mid - 1] + sorted[mid]) / 2);
			return {
				recognized: stepsRecognized,
				total: stepsTotal,
				medianLatencyMs: median,
				restarts,
				learned
			};
		},
		get restarts() {
			return restarts;
		},
		get latencies() {
			return latencies;
		},
		log,
		get logEntries() {
			return logEntries;
		},
		async start() {
			if (running) return;
			running = true;
			paused = false;
			error = null;
			reason = null;
			everListened = false;
			lastActivity = now();
			speaking = opts.speaker.speaking;
			unsubSpeaker?.();
			unsubSpeaker =
				opts.speaker.onSpeakingChange?.((s) => {
					speaking = s;
					if (!s) mutedUntil = now() + muteTailMs;
				}) ?? null;
			if (typeof document !== 'undefined' && !visibilityHandler) {
				visibilityHandler = onVisibility;
				document.addEventListener('visibilitychange', visibilityHandler);
			}
			if (!onlineHandler) {
				onlineHandler = onOnline;
				onlineTarget()?.addEventListener('online', onlineHandler);
			}
			timer ??= setInterval(tick, opts.tickMs ?? 200);
			await startEngine();
		},
		stop() {
			running = false;
			paused = false;
			listening = false;
			engine.stop();
			status = 'off';
			level = 0;
			if (timer) clearInterval(timer);
			timer = null;
			unsubSpeaker?.();
			unsubSpeaker = null;
			if (visibilityHandler && typeof document !== 'undefined')
				document.removeEventListener('visibilitychange', visibilityHandler);
			visibilityHandler = null;
			if (onlineHandler) onlineTarget()?.removeEventListener('online', onlineHandler);
			onlineHandler = null;
		},
		async resume() {
			if (!running || !paused) return;
			paused = false;
			lastActivity = now();
			record('', false, 'resumed', null);
			await startEngine();
		},
		setPhase(next, o) {
			const t = now();
			lastActivity = t;
			if (next === 'set' && !o?.keepCount) notUnderstood = 0;
			session.setPhase(next, t, o);
			syncSession();
			if (
				paused &&
				(next === 'set' ||
					next === 'rest' ||
					next === 'correction' ||
					next === 'hold_ready' ||
					next === 'hold')
			)
				void this.resume();
		},
		tick,
		setRestStart(open) {
			restOpen = open;
			session.setRestStart(open);
		},
		resetStats() {
			stepsRecognized = 0;
			stepsTotal = 0;
			learned = [];
			latencies = [];
			restarts = 0;
		},
		destroy() {
			this.stop();
			unsubLog();
		}
	};
}
