import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VoiceLogEntryL5 } from '$lib/domain/ext-l5';
import { createVoiceController } from '$lib/voice/controller.svelte';
import { FakeEngine } from '$lib/voice/engines/fake';
import { createVoiceLog } from '$lib/voice/log';
import type { Fixture } from './run-fixture';
import counting from './fixtures/counting.json';
import hardening from './fixtures/hardening.json';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function replay(f: Fixture) {
	const engine = new FakeEngine();
	let clock = 0;
	const log = createVoiceLog({ enabled: true });
	const rejected: number[] = [];
	const c = createVoiceController({
		engine,
		speaker: { speaking: false, say: async () => {} },
		now: () => clock,
		log,
		onIntent: () => {},
		onRejected: (n) => rejected.push(n)
	});
	await c.start();
	c.setPhase(f.phase);
	for (const e of f.events) {
		clock = e.t;
		engine.emit(e.text, e.final);
	}
	const summaries = (log.entries() as VoiceLogEntryL5[]).filter((e) => e.effect === 'set-summary');
	c.destroy();
	return { summaries, rejected };
}

describe('set-summary journal event', () => {
	it('is written at validation with timestamps and counts', async () => {
		const f = (hardening as Fixture[]).find((x) => x.name.startsWith('stop right after'))!;
		const { summaries } = await replay(f);
		expect(summaries).toHaveLength(1);
		expect(summaries[0].summary).toMatchObject({
			countedByVoice: 2,
			filled: 0,
			ignored: 0,
			notUnderstood: 0,
			final: 2,
			firstCountAt: 500,
			repAts: [500, 1500],
			stopAt: 2100,
			validatedAt: 2100
		});
	});

	it('counts filled reps and rejected numbers', async () => {
		const f: Fixture = {
			name: 'filled and rejected',
			phase: 'set',
			events: [
				{ text: 'un deux cinq', final: true, t: 1000 },
				{ text: 'vingt', final: true, t: 2000 },
				{ text: 'stop', final: true, t: 3000 }
			],
			intents: [],
			count: 5
		};
		const { summaries, rejected } = await replay(f);
		expect(summaries[0].summary).toMatchObject({
			countedByVoice: 3,
			filled: 2,
			ignored: 1,
			final: 5
		});
		expect(rejected).toEqual([20]);
	});

	it('is absent when no stop validated', async () => {
		const f = (counting as Fixture[])[0];
		expect((await replay(f)).summaries).toHaveLength(0);
	});
});
