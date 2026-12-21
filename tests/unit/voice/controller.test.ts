import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceIntent } from '$lib/domain/voice';
import { createVoiceController } from '$lib/voice/controller.svelte';
import { FakeEngine, toDelays } from '$lib/voice/engines/fake';
import { chooseEngine, selectEngine } from '$lib/voice/engines/select';
import { createVoiceLog } from '$lib/voice/log';
import { createModelManager } from '$lib/voice/model';
import { WebSpeechEngine } from '$lib/voice/engines/webspeech';
import { VoskEngine } from '$lib/voice/engines/vosk';
import { runFixture, type Fixture } from './run-fixture';

const modules = import.meta.glob<Fixture[]>('./fixtures/*.json', {
	eager: true,
	import: 'default'
});
const fixtures = Object.entries(modules).flatMap(([file, cases]) =>
	cases.map((c) => [`${file.split('/').pop()}: ${c.name}`, c] as const)
);

function makeSpeaker() {
	let speaking = false;
	const subs = new Set<(s: boolean) => void>();
	return {
		lastText: 'Série 2 sur 3',
		get speaking() {
			return speaking;
		},
		say: async () => {},
		onSpeakingChange(cb: (s: boolean) => void) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		set(s: boolean) {
			speaking = s;
			subs.forEach((cb) => cb(s));
		}
	};
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('controller + FakeEngine reproduce the fixtures', () => {
	it('has fixtures', () => expect(fixtures.length).toBeGreaterThanOrEqual(60));

	it.each(fixtures)('%s', async (_n, f) => {
		const engine = new FakeEngine();
		const speaker = makeSpeaker();
		let clock = 0;
		const intents: VoiceIntent[] = [];
		const c = createVoiceController({
			engine,
			speaker,
			now: () => clock,
			personal: f.personal,
			onIntent: (i) => intents.push(i)
		});
		await c.start();
		c.setPhase(f.phase);
		c.setRestStart(!!f.restStart);
		for (const e of f.events) {
			clock = e.t;
			engine.emit(e.text, e.final);
		}
		const direct = runFixture(f);
		expect(intents).toEqual(direct.intents);
		expect(intents).toEqual(f.intents);
		expect(c.count).toBe(direct.count);
		expect(c.phase).toBe(direct.phase);
		c.destroy();
	});
});

describe('FakeEngine', () => {
	it('replays delays and accepts fixture timestamps', async () => {
		expect(
			toDelays([
				{ text: 'a', final: false, t: 400 },
				{ text: 'b', final: true, t: 1000 },
				{ text: 'c', final: false, delayMs: 50 }
			]).map((e) => e.delayMs)
		).toEqual([400, 600, 50]);
		const seen: string[] = [];
		const engine = new FakeEngine({
			script: [
				{ text: 'un', final: false, delayMs: 100 },
				{ text: 'un deux', final: false, delayMs: 100 }
			]
		});
		await engine.start([], {
			onPartial: (t) => seen.push(t),
			onFinal: () => {},
			onError: () => {},
			onListening: () => {}
		});
		vi.advanceTimersByTime(150);
		expect(seen).toEqual(['un']);
		vi.advanceTimersByTime(100);
		expect(seen).toEqual(['un', 'un deux']);
	});
});

describe('controller behaviour', () => {
	async function setup(extra: Partial<Parameters<typeof createVoiceController>[0]> = {}) {
		const engine = new FakeEngine();
		const speaker = makeSpeaker();
		let clock = 10_000;
		const intents: VoiceIntent[] = [];
		const infos: (number | null)[] = [];
		const c = createVoiceController({
			engine,
			speaker,
			now: () => clock,
			onIntent: (i, info) => {
				intents.push(i);
				infos.push(info.latencyMs);
			},
			...extra
		});
		await c.start();
		return {
			engine,
			speaker,
			c,
			intents,
			infos,
			at: (t: number) => (clock = t),
			advance: (ms: number) => (clock += ms),
			clock: () => clock
		};
	}

	it('exposes status, last heard text and engine', async () => {
		const s = await setup();
		expect(s.c.status).toBe('listening');
		expect(s.c.engineId).toBe('fake');
		s.c.setPhase('set');
		s.engine.emit('un', false);
		expect(s.c.status).toBe('heard');
		expect(s.c.lastHeard).toBe('un');
		s.advance(100);
		s.engine.emit('un stop', false);
		expect(s.c.status).toBe('keyword');
		s.advance(1000);
		s.c.tick();
		expect(s.c.status).toBe('listening');
		s.c.stop();
		expect(s.c.status).toBe('off');
	});

	it('ignores results while the speaker talks and 300 ms after', async () => {
		const s = await setup();
		s.c.setPhase('set');
		s.speaker.set(true);
		s.engine.emit('un', false);
		s.advance(2000);
		s.speaker.set(false);
		s.advance(299);
		s.engine.emit('un', false);
		expect(s.intents).toEqual([]);
		s.engine.emit('un', true); // utterance overlapping the announcement is dropped entirely
		s.advance(400);
		s.engine.emit('un', false);
		expect(s.intents).toEqual([{ type: 'count', n: 1, filled: [] }]);
		expect(s.c.logEntries.some((e) => e.effect.startsWith('ignored: '))).toBe(true);
	});

	it('does not process words heard in the 300 ms tail', async () => {
		const s = await setup();
		s.c.setPhase('set');
		s.speaker.set(true);
		s.advance(500);
		s.speaker.set(false);
		s.advance(100);
		s.engine.emit('un', false);
		s.advance(100);
		s.engine.emit('un', true);
		s.advance(200);
		s.engine.emit('un', false);
		expect(s.intents).toEqual([{ type: 'count', n: 1, filled: [] }]);
	});

	it('pauses after 3 minutes without speech outside a set, resumes on the next set', async () => {
		const s = await setup();
		s.c.setPhase('idle');
		s.advance(179_000);
		s.c.tick();
		expect(s.c.paused).toBe(false);
		s.advance(2000);
		s.c.tick();
		expect(s.c.paused).toBe(true);
		expect(s.c.status).toBe('off');
		s.c.setPhase('set');
		expect(s.c.paused).toBe(false);
		await vi.advanceTimersByTimeAsync(0);
		expect(s.c.status).toBe('listening');
		s.engine.emit('un', false);
		expect(s.intents).toHaveLength(1);
	});

	it.each(['rest', 'correction', 'hold_ready'] as const)(
		'never pauses for lack of speech in %s',
		async (phase) => {
			const s = await setup();
			s.c.setPhase(phase);
			s.advance(600_000);
			s.c.tick();
			expect(s.c.paused).toBe(false);
			expect(s.c.status).toBe('listening');
		}
	);

	it('resumes when a rest starts after an idle pause', async () => {
		const s = await setup();
		s.c.setPhase('idle');
		s.advance(200_000);
		s.c.tick();
		expect(s.c.paused).toBe(true);
		s.c.setPhase('rest');
		expect(s.c.paused).toBe(false);
		await vi.advanceTimersByTimeAsync(0);
		expect(s.c.status).toBe('listening');
	});

	it('hears « go » right after the end-of-rest announcement (no contamination left)', async () => {
		const s = await setup();
		s.c.setPhase('rest');
		s.speaker.set(true);
		s.engine.emit('allez', false); // partial heard while the announcement plays
		s.advance(1500);
		s.speaker.set(false);
		s.advance(301); // past the 300 ms tail
		s.engine.emit('go', false);
		expect(s.intents).toEqual([{ type: 'skip_rest', start: true }]);
	});

	it('takes a command said over an announcement, never a number', async () => {
		const s = await setup();
		s.c.setPhase('rest');
		s.speaker.set(true);
		s.engine.emit('douze', false);
		expect(s.intents).toEqual([]);
		s.engine.emit('douze go', false);
		expect(s.intents).toEqual([{ type: 'skip_rest', start: true }]);
	});

	it('ignores a command the announcement itself may have produced (« gobelet » → « go »)', async () => {
		const s = await setup();
		s.speaker.lastText = 'Ensuite : Squat gobelet, 16 kilos';
		s.c.setPhase('rest');
		s.speaker.set(true);
		s.engine.emit('go', false);
		s.speaker.set(false);
		s.advance(100);
		s.engine.emit('go', false);
		expect(s.intents).toEqual([]);
	});

	it('exposes `restarting` while the engine restarts, so the mic does not claim to listen', async () => {
		const listeners = new Map<string, () => void>();
		vi.stubGlobal('document', {
			visibilityState: 'visible',
			addEventListener: (n: string, f: () => void) => listeners.set(n, f),
			removeEventListener: (n: string) => listeners.delete(n)
		});
		try {
			const s = await setup();
			let release: () => void = () => {};
			vi.spyOn(s.engine, 'start').mockImplementation(() => new Promise<void>((r) => (release = r)));
			listeners.get('visibilitychange')?.();
			expect(s.c.restarting).toBe(true);
			release();
			await vi.advanceTimersByTimeAsync(0);
			expect(s.c.restarting).toBe(false);
			s.c.stop();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('does not pause during a set', async () => {
		const s = await setup();
		s.c.setPhase('set');
		s.advance(600_000);
		s.c.tick();
		expect(s.c.paused).toBe(false);
	});

	it('resume() restarts the engine', async () => {
		const s = await setup();
		s.c.setPhase('idle');
		s.advance(200_000);
		s.c.tick();
		expect(s.c.paused).toBe(true);
		await s.c.resume();
		expect(s.c.paused).toBe(false);
		expect(s.c.status).toBe('listening');
	});

	it('expires the correction window through tick', async () => {
		const s = await setup();
		s.c.setPhase('set');
		s.engine.emit('un deux stop', false);
		expect(s.c.phase).toBe('correction');
		s.advance(10_001);
		s.c.tick();
		expect(s.c.phase).toBe('rest');
	});

	it('measures latency from the first provisional to the intent', async () => {
		const s = await setup();
		s.c.setPhase('set');
		s.engine.emit('hum', false);
		s.advance(250);
		s.engine.emit('un', false);
		expect(s.infos).toEqual([250]);
		expect(s.c.latencies).toEqual([250]);
	});

	it('goes unavailable on a fatal engine error', async () => {
		const s = await setup();
		s.engine.fail('not_allowed');
		expect(s.c.status).toBe('unavailable');
		expect(s.c.error).toBe('not_allowed');
	});

	it('restarts the engine when the page returns to the foreground and counts it', async () => {
		const listeners = new Map<string, () => void>();
		vi.stubGlobal('document', {
			visibilityState: 'visible',
			addEventListener: (n: string, f: () => void) => listeners.set(n, f),
			removeEventListener: (n: string) => listeners.delete(n)
		});
		try {
			const s = await setup();
			listeners.get('visibilitychange')?.();
			await vi.advanceTimersByTimeAsync(0);
			expect(s.c.restarts).toBe(1);
			expect(s.c.status).toBe('listening');
			expect(s.c.restarting).toBe(false);
			s.c.setPhase('set');
			s.engine.emit('un', false);
			expect(s.intents).toHaveLength(1);
			s.c.stop();
			expect(listeners.size).toBe(0);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});

describe('voice log', () => {
	it('keeps the last 200 entries and can be disabled', () => {
		const log = createVoiceLog();
		for (let i = 0; i < 250; i++)
			log.add({
				at: i,
				engine: 'fake',
				final: false,
				text: String(i),
				phase: 'set',
				effect: '',
				latencyMs: null
			});
		expect(log.entries()).toHaveLength(200);
		expect(log.entries()[0].text).toBe('50');
		log.enabled = false;
		log.add({
			at: 0,
			engine: 'fake',
			final: false,
			text: 'x',
			phase: 'set',
			effect: '',
			latencyMs: null
		});
		expect(log.entries()).toHaveLength(200);
	});

	it('the controller journals notable events', async () => {
		const log = createVoiceLog();
		const engine = new FakeEngine();
		const c = createVoiceController({ engine, speaker: makeSpeaker(), onIntent: () => {}, log });
		await c.start();
		c.setPhase('set');
		engine.emit('un', false);
		expect(log.entries().some((e) => e.effect.startsWith('count 1'))).toBe(true);
		c.destroy();
	});
});

describe('engine selection', () => {
	it('prefers the configured engine when usable, falls back otherwise', () => {
		expect(chooseEngine('vosk', { voskReady: true, webSpeech: true })).toBe('vosk');
		expect(chooseEngine('vosk', { voskReady: false, webSpeech: true })).toBe('webspeech');
		expect(chooseEngine('vosk', { voskReady: false, webSpeech: false })).toBeNull();
		expect(chooseEngine('webspeech', { voskReady: true, webSpeech: true })).toBe('webspeech');
		expect(chooseEngine('webspeech', { voskReady: true, webSpeech: false })).toBe('vosk');
	});

	it('selectEngine builds the engine from availability', async () => {
		const models = createModelManager({ caches: undefined });
		const vosk = new VoskEngine({ models });
		vi.spyOn(vosk, 'isReady').mockResolvedValue(false);
		const ws = new WebSpeechEngine({ ctor: null });
		expect(await selectEngine('vosk', { models, vosk, webspeech: ws })).toBeNull();
		const ws2 = new WebSpeechEngine({ ctor: class {} as never });
		expect((await selectEngine('vosk', { models, vosk, webspeech: ws2 }))?.id).toBe('webspeech');
		vi.spyOn(vosk, 'isReady').mockResolvedValue(true);
		expect((await selectEngine('vosk', { models, vosk, webspeech: ws2 }))?.id).toBe('vosk');
	});
});
