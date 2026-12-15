import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createVoiceController } from '$lib/voice/controller.svelte';
import { FakeEngine } from '$lib/voice/engines/fake';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(personal?: { word: string; n: number }[]) {
	const engine = new FakeEngine();
	const say = vi.fn(async () => {});
	const online = new EventTarget();
	let clock = 0;
	const c = createVoiceController({
		engine,
		speaker: { speaking: false, say },
		now: () => clock,
		personal,
		onlineTarget: online,
		onIntent: () => {}
	});
	return { engine, c, say, online, at: (t: number) => (clock = t) };
}

describe('L7 scenario 7-1 / 7-2: availability and automatic relaunch', () => {
	it('7-1: a network error makes the voice unavailable (offline)', async () => {
		const { c, engine } = setup();
		await c.start();
		expect(c.available).toBe(true);
		expect(c.reason).toBeNull();
		engine.fail('network');
		expect(c.available).toBe(false);
		expect(c.reason).toBe('offline');
		c.destroy();
	});

	it('7-2: the online event relaunches listening, silently', async () => {
		const { c, engine, say, online } = setup();
		await c.start();
		engine.fail('network');
		const start = vi.spyOn(engine, 'start');
		online.dispatchEvent(new Event('online'));
		expect(start).toHaveBeenCalledTimes(1);
		expect(c.available).toBe(true);
		expect(c.reason).toBeNull();
		expect(c.status).toBe('listening');
		expect(c.restarts).toBe(0);
		expect(say).not.toHaveBeenCalled();
		c.destroy();
	});

	it('online does nothing when the voice was never offline', async () => {
		const { c, engine, online } = setup();
		await c.start();
		const start = vi.spyOn(engine, 'start');
		online.dispatchEvent(new Event('online'));
		expect(start).not.toHaveBeenCalled();
		c.destroy();
	});

	it('denied and unsupported are fatal and not retried on online', async () => {
		for (const [code, reason] of [
			['not_allowed', 'denied'],
			['unsupported', 'unsupported'],
			['model_missing', 'unsupported']
		] as const) {
			const { c, engine, online } = setup();
			await c.start();
			engine.fail(code);
			expect(c.available).toBe(false);
			expect(c.reason).toBe(reason);
			const start = vi.spyOn(engine, 'start');
			online.dispatchEvent(new Event('online'));
			expect(start).not.toHaveBeenCalled();
			c.destroy();
		}
	});

	it('stops listening to online after stop()', async () => {
		const { c, engine, online } = setup();
		await c.start();
		engine.fail('network');
		c.stop();
		const start = vi.spyOn(engine, 'start');
		online.dispatchEvent(new Event('online'));
		expect(start).not.toHaveBeenCalled();
	});
});

describe('L7 scenario 7-3: recognition measures', () => {
	it('counts 1..20 with "cette" for 7: 19/20, median delay, learned word', async () => {
		const { c, engine, at } = setup();
		await c.start();
		c.setPhase('set');
		const words =
			'un deux trois quatre cinq six cette huit neuf dix onze douze treize quatorze quinze seize dix sept dix huit dix neuf vingt'.split(
				' '
			);
		// "dix sept" etc. are two tokens: merge them back into 20 reps.
		const reps: string[] = [];
		for (let i = 0; i < words.length; i++) {
			if (words[i] === 'dix' && words[i + 1] && ['sept', 'huit', 'neuf'].includes(words[i + 1]))
				reps.push(`${words[i]} ${words[++i]}`);
			else reps.push(words[i]);
		}
		expect(reps).toHaveLength(20);
		let t = 0;
		for (const w of reps) {
			at((t += 1000));
			engine.emit(w, false);
			at((t += 200 + (reps.indexOf(w) % 2) * 100));
			engine.emit(w, true);
		}
		expect(c.count).toBe(20);
		const s = c.stats;
		expect(s.recognized).toBe(19);
		expect(s.total).toBe(20);
		expect(s.learned).toEqual([{ word: 'cette', n: 7 }]);
		expect(s.restarts).toBe(0);
		expect(s.medianLatencyMs).toBe(0);
		c.resetStats();
		expect(c.stats).toMatchObject({ recognized: 0, total: 0, learned: [], medianLatencyMs: null });
		c.destroy();
	});

	it('exposes a median delay from multi-step utterances', async () => {
		const { c, engine, at } = setup();
		await c.start();
		c.setPhase('set');
		at(1000);
		engine.emit('un', false);
		at(1300);
		engine.emit('un deux', false);
		at(1900);
		engine.emit('un deux trois', false);
		expect(c.stats.total).toBe(3);
		expect(c.stats.medianLatencyMs).not.toBeNull();
		c.destroy();
	});
});
