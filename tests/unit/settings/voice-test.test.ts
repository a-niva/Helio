import { describe, expect, it, vi } from 'vitest';
import { createVoiceController } from '$lib/voice/controller.svelte';
import { FakeEngine } from '$lib/voice/engines/fake';
import type { VoiceStats } from '$lib/voice';
import { STR, fmt } from '$lib/ui/strings.fr';
import { gridCells, mergeMappings, removeMapping, verdictOf } from '$lib/settings';

const stats = (o: Partial<VoiceStats> = {}): VoiceStats => ({
	recognized: 20,
	total: 20,
	medianLatencyMs: 400,
	restarts: 0,
	learned: [],
	...o
});

describe('verdictOf', () => {
	it('is good when everything is heard', () => expect(verdictOf(stats())).toBe('good'));
	it('is learned when a homophone was accepted', () =>
		expect(verdictOf(stats({ recognized: 19, learned: [{ word: 'cette', n: 7 }] }))).toBe(
			'learned'
		));
	it('is hard when many numbers are missed', () =>
		expect(verdictOf(stats({ recognized: 10, total: 20 }))).toBe('hard'));
	it('is hard when the voice is slow', () =>
		expect(verdictOf(stats({ medianLatencyMs: 2200 }))).toBe('hard'));
});

describe('grid and mappings', () => {
	it('marks filled and learned numbers', () => {
		const cells = gridCells([1, 2, 3, 5], [4], [{ word: 'cette', n: 7 }]);
		expect(cells).toHaveLength(20);
		expect(cells.slice(0, 7)).toEqual(['ok', 'ok', 'ok', 'fill', 'ok', 'todo', 'fill']);
	});

	it('merges and removes learned words', () => {
		const merged = mergeMappings(
			[{ word: 'cette', n: 7 }],
			[
				{ word: 'cette', n: 7 },
				{ word: 'cat', n: 4 }
			]
		);
		expect(merged).toEqual([
			{ word: 'cette', n: 7 },
			{ word: 'cat', n: 4 }
		]);
		expect(removeMapping(merged, 'cette')).toEqual([{ word: 'cat', n: 4 }]);
	});
});

describe('S20 with FakeEngine (cette for 7)', () => {
	it('reaches 20, detects the learned word and gives the learned verdict', async () => {
		vi.useFakeTimers();
		try {
			const engine = new FakeEngine();
			const reached: number[] = [];
			const c = createVoiceController({
				engine,
				speaker: { speaking: false, say: async () => {} },
				onIntent: (i) => {
					if (i.type === 'count') reached.push(i.n);
				}
			});
			await c.start();
			c.resetStats();
			c.setPhase('set');
			const words = ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'cette'];
			const more = [
				'huit',
				'neuf',
				'dix',
				'onze',
				'douze',
				'treize',
				'quatorze',
				'quinze',
				'seize'
			];
			const tail = ['dix sept', 'dix huit', 'dix neuf', 'vingt'];
			let text = '';
			for (const w of [...words, ...more, ...tail]) {
				text = text ? `${text} ${w}` : w;
				engine.emit(text);
				await vi.advanceTimersByTimeAsync(50);
			}
			expect(reached.at(-1)).toBe(20);
			expect(c.stats.learned).toEqual([{ word: 'cette', n: 7 }]);
			expect(c.stats.recognized).toBe(19);
			expect(verdictOf(c.stats)).toBe('learned');
			expect(fmt(STR['L-27'].learned, { word: 'cette', n: 7 })).toContain('cette');
			c.destroy();
		} finally {
			vi.useRealTimers();
		}
	});
});
