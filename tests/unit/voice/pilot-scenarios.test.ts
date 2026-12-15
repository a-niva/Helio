import { describe, it, expect } from 'vitest';
import { createVoiceSession } from '$lib/voice';
const run = (steps: [string, boolean][], phase: 'set' | 'rest' = 'set') => {
	const s = createVoiceSession();
	s.setPhase(phase, 0);
	const out: string[] = [];
	let t = 0;
	for (const [txt, fin] of steps) {
		t += 400;
		for (const i of s.feed(txt, fin, t).intents) out.push(i.type + ('n' in i ? i.n : ''));
	}
	return { out, count: s.getCount(), phase: s.getPhase() };
};
describe('pilot spot checks', () => {
	it('vosk-like per-rep utterances 1..15 then stop', () => {
		const w =
			'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze'.split(
				' '
			);
		const steps: [string, boolean][] = [];
		for (const x of w) steps.push([x, false], [x, true]);
		steps.push(['stop', true]);
		const r = run(steps);
		expect(r.out.filter((o) => o.startsWith('count')).length).toBe(15);
		expect(r.out.at(-1)).toBe('validate');
	});
	it('music lyric with vingt mid-count ignored', () => {
		const r = run([
			['un deux trois', true],
			['vingt', true],
			['quatre', true]
		]);
		expect(r.count).toBe(4);
	});
	it('long continuous utterance with partial growth', () => {
		const r = run([
			['un', false],
			['un deux', false],
			['un deux trois quatre', false],
			['un deux trois quatre cinq stop', false],
			['un deux trois quatre cinq stop', true]
		]);
		expect(r.out.filter((o) => o === 'validate').length).toBe(1);
		expect(r.count).toBe(5);
	});
	it('rest: stop skips once', () => {
		const r = run(
			[
				['stop', false],
				['stop', true]
			],
			'rest'
		);
		expect(r.out).toEqual(['skip_rest']);
	});
});
