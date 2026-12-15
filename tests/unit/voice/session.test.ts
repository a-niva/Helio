import { describe, expect, it } from 'vitest';
import { createVoiceSession } from '$lib/voice';

describe('voice session', () => {
	it('logs readable effects', () => {
		const s = createVoiceSession();
		s.setPhase('set', 0);
		const r = s.feed('un deux quatre cette', false, 0);
		expect(r.log).toEqual([
			'count 1',
			'count 2',
			'count 4 (filled 3)',
			'ignored: weak 7 ignored (expected 5)'
		]);
		// replay: no duplicated lines
		expect(s.feed('un deux quatre cette', false, 10).log).toEqual([]);
	});

	it('entering set restarts the counter unless asked to keep it', () => {
		const s = createVoiceSession();
		s.setPhase('set', 0);
		s.feed('un deux trois', true, 0);
		s.setPhase('rest', 1);
		s.setPhase('set', 2);
		expect(s.getCount()).toBe(0);
		s.feed('un deux', true, 3);
		s.setPhase('correction', 4);
		s.setPhase('set', 5, { keepCount: true });
		expect(s.getCount()).toBe(2);
	});

	it('a host phase change consumes the utterance in progress', () => {
		const s = createVoiceSession();
		s.setPhase('rest', 0);
		s.feed('non onze', false, 0);
		s.setPhase('set', 100);
		expect(s.feed('non onze', true, 200).intents).toEqual([]);
		expect(s.getCount()).toBe(0);
	});

	it('tick expires the correction window', () => {
		const s = createVoiceSession();
		s.setPhase('correction', 1000);
		s.tick(10999);
		expect(s.getPhase()).toBe('correction');
		s.tick(11000);
		expect(s.getPhase()).toBe('rest');
	});

	it('reset clears the counter and keeps the phase', () => {
		const s = createVoiceSession();
		s.setPhase('set', 0);
		s.feed('un deux', false, 0);
		s.reset();
		expect(s.getCount()).toBe(0);
		expect(s.getPhase()).toBe('set');
		expect(s.feed('un', true, 1).intents).toEqual([{ type: 'count', n: 1, filled: [] }]);
	});
});
