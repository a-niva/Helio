import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	WebSpeechEngine,
	type SpeechRecognitionLike,
	type SpeechResultEventLike
} from '$lib/voice/engines/webspeech';
import { createVoiceController } from '$lib/voice/controller.svelte';
import type { VoiceEngineHandlers, VoiceIntent } from '$lib/domain/voice';

class FakeRecognition implements SpeechRecognitionLike {
	static instances: FakeRecognition[] = [];
	lang = '';
	continuous = true;
	interimResults = false;
	maxAlternatives = 0;
	onstart: (() => void) | null = null;
	onend: (() => void) | null = null;
	onresult: ((e: SpeechResultEventLike) => void) | null = null;
	onerror: ((e: { error: string }) => void) | null = null;
	started = false;
	constructor() {
		FakeRecognition.instances.push(this);
	}
	start() {
		this.started = true;
		this.onstart?.();
	}
	stop() {}
	abort() {}
	say(text: string, isFinal: boolean) {
		this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal }] });
	}
	end() {
		this.onend?.();
	}
}

function handlers() {
	const h = {
		partials: [] as string[],
		finals: [] as string[],
		errors: [] as string[],
		listening: [] as boolean[]
	};
	const api: VoiceEngineHandlers = {
		onPartial: (t) => h.partials.push(t),
		onFinal: (t) => h.finals.push(t),
		onError: (c) => h.errors.push(c),
		onListening: (l) => h.listening.push(l)
	};
	return { h, api };
}

beforeEach(() => {
	vi.useFakeTimers();
	FakeRecognition.instances = [];
});
afterEach(() => vi.useRealTimers());

describe('WebSpeechEngine', () => {
	it('listens continuously in French with interim results (fewer restarts, fewer mic beeps)', async () => {
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], handlers().api);
		const r = FakeRecognition.instances[0];
		expect([r.lang, r.continuous, r.interimResults]).toEqual(['fr-FR', true, true]);
	});

	it('continuous: forwards only the results after resultIndex', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		const first = { 0: { transcript: 'un deux' }, isFinal: true };
		r.onresult?.({ resultIndex: 0, results: [first] });
		r.onresult?.({
			resultIndex: 1,
			results: [first, { 0: { transcript: ' trois' }, isFinal: false }]
		});
		r.onresult?.({
			resultIndex: 1,
			results: [first, { 0: { transcript: ' trois quatre' }, isFinal: true }]
		});
		expect(h.finals).toEqual(['un deux', 'trois quatre']);
		expect(h.partials).toEqual(['trois']);
	});

	it('forwards partials and finals', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		r.say('un deux', false);
		r.say('un deux trois', true);
		expect(h.partials).toEqual(['un deux']);
		expect(h.finals).toEqual(['un deux trois']);
	});

	it('restarts 150 ms after onend while active', async () => {
		const { api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		FakeRecognition.instances[0].end();
		vi.advanceTimersByTime(149);
		expect(FakeRecognition.instances).toHaveLength(1);
		vi.advanceTimersByTime(2);
		expect(FakeRecognition.instances).toHaveLength(2);
		expect(FakeRecognition.instances[1].started).toBe(true);
	});

	it('does not restart after stop()', async () => {
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], handlers().api);
		const r = FakeRecognition.instances[0];
		e.stop();
		r.end();
		vi.advanceTimersByTime(1000);
		expect(FakeRecognition.instances).toHaveLength(1);
	});

	it('stops without restarting on not-allowed', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		r.onerror?.({ error: 'not-allowed' });
		r.end();
		vi.advanceTimersByTime(10_000);
		expect(h.errors).toEqual(['not_allowed']);
		expect(FakeRecognition.instances).toHaveLength(1);
	});

	it('stops without restarting on service-not-allowed', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		r.onerror?.({ error: 'service-not-allowed' });
		r.end();
		vi.advanceTimersByTime(10_000);
		expect(h.errors).toEqual(['not_allowed']);
		expect(FakeRecognition.instances).toHaveLength(1);
	});

	it('reports network errors and retries more slowly', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition, networkRetryMs: 3000 });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		r.onerror?.({ error: 'network' });
		r.end();
		vi.advanceTimersByTime(2999);
		expect(FakeRecognition.instances).toHaveLength(1);
		vi.advanceTimersByTime(2);
		expect(FakeRecognition.instances).toHaveLength(2);
		expect(h.errors).toEqual(['network']);
	});

	it('treats no-speech as a normal end', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: FakeRecognition });
		await e.start([], api);
		const r = FakeRecognition.instances[0];
		r.onerror?.({ error: 'no-speech' });
		r.end();
		vi.advanceTimersByTime(151);
		expect(h.errors).toEqual([]);
		expect(FakeRecognition.instances).toHaveLength(2);
	});

	it('reports unsupported without API', async () => {
		const { h, api } = handlers();
		const e = new WebSpeechEngine({ ctor: null });
		expect(await e.isReady()).toBe(false);
		await e.start([], api);
		expect(h.errors).toEqual(['unsupported']);
	});

	it('through the controller, nothing is processed while the speaker talks and 300 ms after', async () => {
		let speaking = false;
		let cb: (s: boolean) => void = () => {};
		const speaker = {
			get speaking() {
				return speaking;
			},
			say: async () => {},
			onSpeakingChange(f: (s: boolean) => void) {
				cb = f;
				return () => {};
			}
		};
		let t = 0;
		const intents: VoiceIntent[] = [];
		const engine = new WebSpeechEngine({ ctor: FakeRecognition });
		const c = createVoiceController({
			engine,
			speaker,
			now: () => t,
			onIntent: (i) => intents.push(i)
		});
		await c.start();
		c.setPhase('set');
		const r = FakeRecognition.instances[0];
		speaking = true;
		cb(true);
		r.say('un', false);
		expect(intents).toEqual([]);
		speaking = false;
		t = 1000;
		cb(false);
		t = 1200;
		r.say('un', false);
		expect(intents).toEqual([]);
		c.destroy();
	});
});
