import { describe, expect, it } from 'vitest';
import {
	browserPostureSource,
	createPostureDetector,
	fakePostureSource,
	type MotionSample
} from '../../../src/lib/device/posture';
import type { Posture } from '../../../src/lib/domain/device';
import { EXPECTED, pickup, rng, segment, type Kind } from './traces';

function run(samples: MotionSample[], det = createPostureDetector()) {
	const events: { t: number; p: Posture }[] = [];
	let t = 0;
	det.subscribe((p) => events.push({ t, p }));
	for (const s of samples) {
		t = s.t;
		det.push(s);
	}
	return events;
}

describe('posture detector', () => {
	it('goes posed within 2 s of a phone lying still', () => {
		const r = rng(1);
		const ev = run(segment('still', 0, 5000, r));
		expect(ev).toHaveLength(1);
		expect(ev[0].p).toBe('posed');
		expect(ev[0].t).toBeLessThanOrEqual(2000);
	});

	it('goes hand within 600 ms when picked up and tilted', () => {
		const r = rng(2);
		const base = segment('still', 0, 3000, r);
		const ev = run([...base, ...pickup(3000, r), ...segment('hold_tilted', 4000, 3000, r)]);
		expect(ev.map((e) => e.p)).toEqual(['posed', 'hand']);
		expect(ev[1].t - 3000).toBeLessThanOrEqual(600);
	});

	it('counts a phone leaning on a wall as posed during a set, until it is picked up', () => {
		const r = rng(5);
		// lying flat turned upright: same stillness, gravity along the screen
		const lean = (s: MotionSample): MotionSample => ({ ...s, ay: s.az, az: s.ay });
		const leaning = segment('still', 0, 3000, r).map(lean);
		expect(run(leaning)).toEqual([]);
		const det = createPostureDetector();
		det.anyTilt(true);
		const moved = [...pickup(3000, r), ...segment('hold_tilted', 4000, 2000, r)];
		expect(
			run([...leaning, ...moved], det)
				.map((e) => e.p)
				.slice(0, 2)
		).toEqual(['posed', 'hand']);
	});

	it('stays posed on a slightly vibrating bench', () => {
		const r = rng(3);
		const ev = run(segment('bench', 0, 60000, r));
		expect(ev.map((e) => e.p)).toEqual(['posed']);
	});

	it('stays hand while walking with the phone', () => {
		const r = rng(4);
		expect(run(segment('walk', 0, 30000, r))).toEqual([]);
	});

	it('does not switch to posed when held tilted and still', () => {
		const r = rng(5);
		expect(run(segment('hold_tilted', 0, 20000, r))).toEqual([]);
	});

	it('lock() prevents switching', () => {
		const r = rng(6);
		const det = createPostureDetector();
		const events: Posture[] = [];
		det.subscribe((p) => events.push(p));
		const samples = segment('still', 0, 6000, r);
		det.lock(10_000); // before any sample: uses opts.now
		for (const s of samples) det.push(s);
		// now() is performance.now() (small), lock relative to it: use lastT-based lock instead
		det.reset();
		events.length = 0;
		det.push(samples[0]);
		det.lock(4000);
		for (const s of samples.slice(1)) det.push(s);
		expect(events).toEqual(['posed']);
		expect(samples.at(-1)!.t).toBeGreaterThan(4000);
		// posed was emitted only after the lock expired (>= 4000 ms)
		const det2 = createPostureDetector();
		const at: number[] = [];
		let now = 0;
		det2.subscribe(() => at.push(now));
		det2.push(samples[0]);
		det2.lock(4000);
		for (const s of samples.slice(1)) {
			now = s.t;
			det2.push(s);
		}
		expect(at[0]).toBeGreaterThanOrEqual(4000);
	});

	it('has fewer than 2% unwanted switches over 20 mixed 60 s sequences', () => {
		const kinds: Kind[] = ['still', 'bench', 'walk', 'hold_tilted'];
		let intended = 0;
		let unwanted = 0;
		for (let seq = 0; seq < 20; seq++) {
			const r = rng(100 + seq);
			const samples: MotionSample[] = [];
			const plan: { start: number; end: number; want: Posture }[] = [];
			let t = 0;
			let prev: Posture | null = null;
			while (t < 60_000) {
				const kind = kinds[Math.floor(r.next() * kinds.length)];
				const dur = Math.min(60_000 - t, 6000 + Math.floor(r.next() * 8) * 1000);
				if (prev === 'posed' && EXPECTED[kind] === 'hand') {
					const pk = pickup(t, r);
					samples.push(...pk);
					plan.push({ start: t, end: t + 1000, want: 'hand' });
					t += 1000;
					if (dur <= 1000) {
						prev = 'hand';
						continue;
					}
				}
				const d = prev === 'posed' && EXPECTED[kind] === 'hand' ? dur - 1000 : dur;
				samples.push(...segment(kind, t, d, r));
				plan.push({ start: t, end: t + d, want: EXPECTED[kind] });
				t += d;
				prev = EXPECTED[kind];
			}
			const ev = run(samples);
			// Intended transitions: boundaries where the wanted posture changes.
			let cur: Posture = 'hand';
			for (const seg of plan) {
				if (seg.want !== cur) {
					intended++;
					cur = seg.want;
				}
			}
			for (const e of ev) {
				const seg = plan.find((s) => e.t >= s.start && e.t <= s.end + 2000);
				// A switch is wanted if it lands in (or within 2 s after) a segment wanting that posture.
				const ok = plan.some(
					(s) => s.want === e.p && e.t >= s.start && e.t <= s.end + (s.want === 'posed' ? 0 : 600)
				);
				if (!ok || !seg) unwanted++;
			}
		}
		expect(intended).toBeGreaterThan(50);
		expect(unwanted / intended).toBeLessThan(0.02);
	});
});

describe('browserPostureSource', () => {
	it('reads devicemotion only between start and stop, at ~10 Hz', () => {
		const target = new EventTarget();
		const det = createPostureDetector();
		const pushed: MotionSample[] = [];
		const orig = det.push.bind(det);
		det.push = (s) => {
			pushed.push(s);
			orig(s);
		};
		const src = browserPostureSource(det, { target });
		const fire = (ts: number) => {
			const e = new Event('devicemotion');
			Object.defineProperty(e, 'timeStamp', { value: ts });
			Object.defineProperty(e, 'accelerationIncludingGravity', { value: { x: 0, y: 0, z: 9.8 } });
			target.dispatchEvent(e);
		};
		fire(0);
		expect(pushed).toHaveLength(0);
		src.start();
		for (let ts = 1000; ts < 2000; ts += 16) fire(ts);
		expect(pushed.length).toBeGreaterThanOrEqual(9);
		expect(pushed.length).toBeLessThanOrEqual(11);
		src.stop();
		const n = pushed.length;
		fire(5000);
		expect(pushed).toHaveLength(n);
	});
});

describe('fakePostureSource', () => {
	it('emits on change and honours lock', () => {
		let now = 0;
		const f = fakePostureSource(() => now);
		const got: Posture[] = [];
		f.subscribe((p) => got.push(p));
		f.set('posed');
		f.set('posed');
		f.lock(1000);
		f.set('hand');
		now = 1500;
		f.set('hand');
		expect(got).toEqual(['posed', 'hand']);
	});
});

describe('lastPostureChangeAt (L8-01, scenario 8-1)', () => {
	it('is null before any change and set at the moment of the switch on a replayed trace', () => {
		const det = createPostureDetector();
		expect(det.lastPostureChangeAt).toBeNull();
		const r = rng(1);
		const seen: (number | null)[] = [];
		let t = 0;
		det.subscribe(() => seen.push(det.lastPostureChangeAt));
		for (const s of segment('still', 0, 5000, r)) {
			t = s.t;
			det.push(s);
		}
		expect(seen).toHaveLength(1);
		expect(seen[0]).toBe(det.lastPostureChangeAt);
		expect(det.lastPostureChangeAt).toBeGreaterThan(0);
		expect(det.lastPostureChangeAt).toBeLessThanOrEqual(2000);
		expect(t).toBe(4900);
	});

	it('updates on the switch back to hand and clears on reset', () => {
		const det = createPostureDetector();
		const r = rng(2);
		run(
			[
				...segment('still', 0, 3000, r),
				...pickup(3000, r),
				...segment('hold_tilted', 4000, 2000, r)
			],
			det
		);
		expect(det.posture).toBe('hand');
		expect(det.lastPostureChangeAt).toBeGreaterThanOrEqual(3000);
		expect(det.lastPostureChangeAt).toBeLessThanOrEqual(3600);
		det.reset();
		expect(det.lastPostureChangeAt).toBeNull();
	});

	it('is exposed by the browser source and the fake, not updated while locked', () => {
		const det = createPostureDetector();
		const src = browserPostureSource(det, { target: new EventTarget() });
		expect(src.lastPostureChangeAt).toBeNull();
		let now = 100;
		const f = fakePostureSource(() => now);
		expect(f.lastPostureChangeAt).toBeNull();
		f.set('posed');
		expect(f.lastPostureChangeAt).toBe(100);
		f.lock(1000);
		now = 500;
		f.set('hand');
		expect(f.lastPostureChangeAt).toBe(100);
		now = 1200;
		f.set('hand');
		expect(f.lastPostureChangeAt).toBe(1200);
	});
});
