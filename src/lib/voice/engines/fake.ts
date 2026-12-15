import type { VoiceEngine, VoiceEngineHandlers } from '$lib/domain/voice';

/** One scripted engine result. Fixtures (`t` = absolute ms) are accepted too. */
export interface FakeEvent {
	text: string;
	final: boolean;
	/** Wait before emitting, relative to the previous event. */
	delayMs?: number;
	/** Absolute time from the start of the script (converted to a delay). */
	t?: number;
}

export interface FakeEngineOptions {
	script?: FakeEvent[];
	/** Replaces setTimeout (tests). */
	schedule?: (fn: () => void, ms: number) => unknown;
	cancel?: (id: unknown) => void;
}

export function toDelays(
	events: readonly FakeEvent[]
): { text: string; final: boolean; delayMs: number }[] {
	let prev = 0;
	return events.map((e) => {
		const delayMs = e.delayMs ?? Math.max(0, (e.t ?? prev) - prev);
		if (e.t !== undefined) prev = e.t;
		return { text: e.text, final: e.final, delayMs };
	});
}

/** Replays scripted results; also drivable by hand through `emit`. */
export class FakeEngine implements VoiceEngine {
	readonly id = 'fake' as const;
	private handlers: VoiceEngineHandlers | null = null;
	private timers = new Set<unknown>();
	private readonly schedule: (fn: () => void, ms: number) => unknown;
	private readonly cancel: (id: unknown) => void;
	level = 0;

	constructor(private readonly opts: FakeEngineOptions = {}) {
		this.schedule = opts.schedule ?? ((fn, ms) => setTimeout(fn, ms));
		this.cancel = opts.cancel ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
	}

	async isReady() {
		return true;
	}

	async start(_vocabulary: readonly string[], h: VoiceEngineHandlers) {
		this.handlers = h;
		h.onListening(true);
		if (this.opts.script) this.play(this.opts.script);
	}

	stop() {
		for (const t of this.timers) this.cancel(t);
		this.timers.clear();
		if (this.handlers) this.handlers.onListening(false);
		this.handlers = null;
	}

	getLevel() {
		return this.level;
	}

	/** Emit one result now. No-op if not started. */
	emit(text: string, final = false) {
		if (!this.handlers) return;
		if (final) this.handlers.onFinal(text);
		else this.handlers.onPartial(text);
	}

	/** Schedule events one after the other; resolves when the last one is emitted. */
	play(events: readonly FakeEvent[]): Promise<void> {
		return new Promise((resolve) => {
			const list = toDelays(events);
			let at = 0;
			if (list.length === 0) return resolve();
			list.forEach((e, i) => {
				at += e.delayMs;
				const id = this.schedule(() => {
					this.timers.delete(id);
					this.emit(e.text, e.final);
					if (i === list.length - 1) resolve();
				}, at);
				this.timers.add(id);
			});
		});
	}

	fail(code: Parameters<VoiceEngineHandlers['onError']>[0], detail?: string) {
		this.handlers?.onError(code, detail);
	}
}

export interface FakeVoiceHook {
	engine: FakeEngine;
	emit(text: string, final?: boolean): void;
	play(events: FakeEvent[]): Promise<void>;
}

/** Publishes the engine on `window.__helioFakeVoice` in dev/test builds, or when e2e sets `__HELIO_E2E__`. */
export function exposeFakeVoice(engine: FakeEngine): void {
	const w = globalThis as unknown as Record<string, unknown>;
	const allowed =
		import.meta.env.DEV || import.meta.env.MODE === 'test' || w.__HELIO_E2E__ === true;
	if (!allowed || typeof window === 'undefined') return;
	const hook: FakeVoiceHook = {
		engine,
		emit: (t, f) => engine.emit(t, f),
		play: (ev) => engine.play(ev)
	};
	w.__helioFakeVoice = hook;
}
