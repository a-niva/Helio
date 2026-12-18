import { describe, expect, it } from 'vitest';
import {
	repIntervals,
	rhythmParts,
	rhythmSentence,
	roundTo5,
	showCadence,
	slowdown,
	startingPace,
	rhythmView,
	usualProfile,
	type CadenceInput,
	type Interval
} from '$lib/session/cadence';

const offsets = (gaps: number[]) =>
	gaps.reduce<number[]>((a, g) => [...a, a[a.length - 1] + g], [0]);
const secs = (xs: number[]) => xs.map((sec, i) => ({ rep: i + 2, sec, filled: false }));

const base: CadenceInput = {
	voiceOn: true,
	channel: 'voice_counted',
	isometric: false,
	unilateral: false,
	posed: false,
	restTotalS: 90,
	cadence: { repOffsetsMs: offsets([2000, 2000, 2000, 2000]), filled: [] }
};

describe('showCadence', () => {
	it('shows for 5 timestamped reps in hand posture', () => expect(showCadence(base)).toBe(true));
	it.each([
		['voice off', { voiceOn: false }],
		['announced total', { channel: 'voice_announced' }],
		['tap', { channel: 'tap' }],
		['isometric', { isometric: true }],
		['unilateral', { unilateral: true }],
		['posed, rest under 30 s', { posed: true, restTotalS: 25 }],
		['no cadence', { cadence: null }],
		['4 reps', { cadence: { repOffsetsMs: offsets([2000, 2000, 2000]), filled: [] } }],
		[
			'2 filled',
			{
				cadence: {
					repOffsetsMs: offsets([2000, 2000, 2000, 2000, 2000, 2000]),
					filled: [2, 4]
				}
			}
		],
		[
			'5 reps with 1 filled (4 timestamps)',
			{ cadence: { repOffsetsMs: offsets([2000, 2000, 2000, 2000]), filled: [3] } }
		]
	])('hidden: %s', (_n, patch) =>
		expect(showCadence({ ...base, ...patch } as CadenceInput)).toBe(false)
	);
	it('shows in posed rest of 30 s or more', () =>
		expect(showCadence({ ...base, posed: true, restTotalS: 30 })).toBe(true));
	it('accepts one filled rep when 5 timestamps remain', () =>
		expect(
			showCadence({
				...base,
				cadence: {
					repOffsetsMs: offsets([2000, 2000, 2000, 2000, 2000]),
					filled: [3]
				}
			})
		).toBe(true));
});

describe('repIntervals', () => {
	it('spaces reps 2 to n', () => {
		const r = repIntervals({ repOffsetsMs: [0, 2000, 4500, 6500], filled: [] });
		expect(r.map((x) => [x.rep, x.sec])).toEqual([
			[2, 2],
			[3, 2.5],
			[4, 2]
		]);
	});
	it('splits the interval across a filled rep evenly and marks it', () => {
		const r = repIntervals({ repOffsetsMs: [0, 2000, 6000, 6000, 8000], filled: [3] });
		expect(r).toEqual([
			{ rep: 2, sec: 2, filled: false },
			{ rep: 3, sec: 2, filled: true },
			{ rep: 4, sec: 2, filled: false },
			{ rep: 5, sec: 2, filled: false }
		]);
	});
	it('has no interval for rep 2 when rep 1 is filled', () => {
		const r = repIntervals({ repOffsetsMs: [0, 0, 2000, 4000], filled: [1] });
		expect(r.map((x) => x.rep)).toEqual([3, 4]);
	});
});

describe('startingPace and slowdown', () => {
	it('is the median of the first 3 intervals', () => expect(startingPace([2, 9, 3, 50])).toBe(3));
	it('uses what exists', () => expect(startingPace([2, 4])).toBe(3));
	it('needs 7 reps', () => {
		expect(slowdown([2, 2, 2, 2, 2])).toBeNull();
		expect(slowdown([2, 2, 2, 2, 2, 2])).toBeCloseTo(0);
	});
	it('measures last 3 against first 3', () =>
		expect(slowdown([2, 2, 2, 2, 3, 3, 3])).toBeCloseTo(0.5));
});

describe('usualProfile', () => {
	const set = (xs: number[]): Interval[] => secs(xs);
	it('needs 3 sets per rep and scales to the current pace', () => {
		const h = [set([2, 2, 2, 3]), set([1, 1, 1, 2]), set([4, 4, 4, 4, 8])];
		const p = usualProfile(h, 2)!;
		// per-set normalised: rep 5 reaches 1.5, 2, 1: only 3 sets have reps 2..5; rep 6 only one
		expect(p.map((x) => x.rep)).toEqual([2, 3, 4, 5]);
		expect(p[0].sec).toBeCloseTo(2);
		expect(p[3].sec).toBeCloseTo(((1.5 + 2 + 1) / 3) * 2);
	});
	it('is null under 3 sets', () =>
		expect(usualProfile([set([2, 2, 2]), set([2, 2, 2])], 2)).toBeNull());
	it('keeps the last 10 sets', () => {
		const old = Array.from({ length: 10 }, () => set([1, 1, 1, 1]));
		const recent = Array.from({ length: 10 }, () => set([1, 1, 1, 2]));
		const p = usualProfile([...old, ...recent], 1)!;
		expect(p[3].sec).toBeCloseTo(2);
	});
});

describe('rhythmParts', () => {
	const flat = [2, 2, 2, 2, 2, 2, 2];
	it('gives the key figure and the usual line', () => {
		expect(rhythmParts([2, 2, 2, 2, 2.7, 2.7, 2.7], null)).toEqual({
			figure: '+35\u00a0% sur la fin',
			line: ''
		});
		expect(rhythmParts([2, 2, 2, 2, 1.5, 1.5, 1.5], null).figure).toBe('−25\u00a0% sur la fin');
		expect(rhythmParts(flat, null).figure).toBe('régulier');
	});
	it('keeps the average pace for 5 to 6 reps', () => {
		expect(rhythmParts([2.25, 2.25, 2.25, 2.25], null)).toEqual({
			figure: '',
			line: 'Environ 2,3\u00a0s par rep.'
		});
	});
});

describe('rhythmSentence', () => {
	it('5 to 6 reps: plain pace', () =>
		expect(rhythmSentence([2.25, 2.25, 2.25, 2.25], null)).toBe('Environ 2,3 s par rep.'));
	it('regular under 15 %', () =>
		expect(rhythmSentence([2, 2, 2, 2, 2.2, 2.2, 2.2], null)).toBe(
			'Rythme régulier jusqu’au bout.'
		));
	it('slowdown rounded to 5', () =>
		expect(rhythmSentence([2, 2, 2, 2, 2.7, 2.7, 2.7], null)).toBe(
			'Tes 3 dernières reps ont ralenti de 35 %.'
		));
	it('acceleration', () =>
		expect(rhythmSentence([2, 2, 2, 2, 1.5, 1.5, 1.5], null)).toBe('Tu as accéléré sur la fin.'));
	it('usual suffix with a 10-point margin', () => {
		const s = [2, 2, 2, 2, 2.7, 2.7, 2.7];
		const usual = (k: number) =>
			[2, 3, 4, 5, 6, 7, 8].map((rep, i) => ({ rep, sec: i < 3 ? 2 : 2 * (1 + k) }));
		expect(rhythmSentence(s, usual(0.1))).toMatch(/ Plus que d’habitude\.$/);
		expect(rhythmSentence(s, usual(0.3))).toMatch(/ Comme d’habitude\.$/);
		expect(rhythmSentence(s, usual(0.6))).toMatch(/ Moins que d’habitude\.$/);
	});
	it('rounds to 5', () => {
		expect(roundTo5(37)).toBe(35);
		expect(roundTo5(38)).toBe(40);
	});
});

describe('rhythmView', () => {
	const c = { repOffsetsMs: offsets([2000, 2000, 2000, 2000, 3000, 3000, 3000]), filled: [] };
	it('bundles points, starting pace, sentence and label', () => {
		const v = rhythmView(c, []);
		expect(v.reps).toBe(8);
		expect(v.points[0]).toEqual({ rep: 2, y: 2, filled: false });
		expect(v.baseline).toBe(2);
		expect(v.usual).toBeNull();
		expect(v.label).toBe('RYTHME');
		expect(v.figure).toBe('+50\u00a0% sur la fin');
		expect(v.sentence).toBe('Tes 3 dernières reps ont ralenti de 50\u00a0%.');
	});
	it('adds the usual profile from 3 earlier sets', () => {
		const v = rhythmView(c, [c, c, c]);
		expect(v.usual).not.toBeNull();
		expect(v.sentence).toMatch(/Comme d’habitude\.$/);
	});
});
