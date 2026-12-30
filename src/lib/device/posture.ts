import type { Posture, PostureSource } from '../domain/device';

export interface MotionSample {
	/** Milliseconds, monotonic. */
	t: number;
	/** Acceleration including gravity, m/s^2, device axes (z out of the screen). */
	ax: number;
	ay: number;
	az: number;
}

export interface PostureOptions {
	/** Max tilt (deg) to count as posed. */
	posedTiltDeg: number;
	/** Tilt (deg) above which the phone is in hand. */
	handTiltDeg: number;
	/** Acceleration variance (m/s^2)^2 below which the phone is still. */
	posedVariance: number;
	/** Acceleration variance above which the phone is moving (in hand). */
	handVariance: number;
	/** Stillness duration required before switching to posed. */
	posedHoldMs: number;
	/** Window used to detect a switch to hand. */
	handWindowMs: number;
	/** Clock used by lock() before any sample was received. */
	now: () => number;
}

export const DEFAULT_POSTURE_OPTIONS: PostureOptions = {
	posedTiltDeg: 15,
	handTiltDeg: 30,
	posedVariance: 0.08,
	handVariance: 0.8,
	posedHoldMs: 1500,
	handWindowMs: 500,
	now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
};

export interface PostureTimed {
	/** Timestamp (same clock as samples) of the last accepted posture change; null if none. */
	readonly lastPostureChangeAt: number | null;
}

export interface PostureDetector extends PostureSource, PostureTimed {
	push(sample: MotionSample): void;
	/** While on, a phone lying still counts as posed at any angle (leaning on a wall). */
	anyTilt(on: boolean): void;
	readonly posture: Posture;
	reset(): void;
}

function tiltDeg(x: number, y: number, z: number): number {
	const n = Math.hypot(x, y, z);
	if (n < 1e-6) return 90;
	// z > 0 is screen up; face down gives > 90 deg.
	return (Math.acos(Math.max(-1, Math.min(1, z / n))) * 180) / Math.PI;
}

/** Angle (deg) between two gravity vectors. */
function angleDeg(a: readonly number[], b: readonly number[]): number {
	const n = Math.hypot(...a) * Math.hypot(...b);
	if (n < 1e-6) return 90;
	const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	return (Math.acos(Math.max(-1, Math.min(1, dot / n))) * 180) / Math.PI;
}

function stats(win: MotionSample[]) {
	const n = win.length;
	let mx = 0;
	let my = 0;
	let mz = 0;
	for (const s of win) {
		mx += s.ax;
		my += s.ay;
		mz += s.az;
	}
	mx /= n;
	my /= n;
	mz /= n;
	let v = 0;
	for (const s of win) v += (s.ax - mx) ** 2 + (s.ay - my) ** 2 + (s.az - mz) ** 2;
	return { variance: v / n, tilt: tiltDeg(mx, my, mz), mean: [mx, my, mz] };
}

export function createPostureDetector(opts: Partial<PostureOptions> = {}): PostureDetector {
	const o: PostureOptions = { ...DEFAULT_POSTURE_OPTIONS, ...opts };
	let win: MotionSample[] = [];
	let posture: Posture = 'hand';
	let lockUntil = -Infinity;
	let lastT: number | null = null;
	let changedAt: number | null = null;
	let free = false;
	/** Gravity when the phone was put down: picked up = turned away from it. */
	let rest: number[] | null = null;
	const subs = new Set<(p: Posture) => void>();

	function set(p: Posture, t: number) {
		if (p === posture || t < lockUntil) return;
		posture = p;
		changedAt = t;
		for (const cb of [...subs]) cb(p);
	}

	return {
		push(s) {
			lastT = s.t;
			win.push(s);
			const cutoff = s.t - o.posedHoldMs;
			// Keep one sample at or before the cutoff so the window span is measurable.
			while (win.length > 1 && win[1].t <= cutoff) win.shift();
			const recent = win.filter((w) => w.t > s.t - o.handWindowMs);
			if (recent.length >= 3) {
				const r = stats(recent);
				const tilt = rest ? angleDeg(r.mean, rest) : free ? 0 : r.tilt;
				if (tilt > o.handTiltDeg || r.variance > o.handVariance) {
					// Motion invalidates the stillness history.
					win = recent.slice(-1);
					set('hand', s.t);
					if (posture === 'hand') rest = null;
					return;
				}
			}
			if (posture === 'hand' && s.t - win[0].t >= o.posedHoldMs * 0.95 && win.length >= 5) {
				const a = stats(win);
				if ((free || a.tilt < o.posedTiltDeg) && a.variance < o.posedVariance) {
					set('posed', s.t);
					if (posture !== 'hand') rest = a.mean;
				}
			}
		},
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		lock(ms) {
			// a tap never shortens a longer lock
			lockUntil = Math.max(lockUntil, (lastT ?? o.now()) + ms);
		},
		anyTilt(on) {
			free = on;
		},
		get posture() {
			return posture;
		},
		get lastPostureChangeAt() {
			return changedAt;
		},
		reset() {
			changedAt = null;
			rest = null;
			win = [];
			posture = 'hand';
			lockUntil = -Infinity;
			lastT = null;
		}
	};
}

export interface BrowserPostureSource extends PostureSource, PostureTimed {
	start(): void;
	stop(): void;
	anyTilt(on: boolean): void;
	readonly running: boolean;
}

/** Reads devicemotion at ~10 Hz, only between start() and stop(). */
export function browserPostureSource(
	detector: PostureDetector,
	opts: { intervalMs?: number; target?: EventTarget } = {}
): BrowserPostureSource {
	const interval = opts.intervalMs ?? 100;
	let running = false;
	let lastT = -Infinity;
	const target: EventTarget | undefined =
		opts.target ?? (typeof window !== 'undefined' ? window : undefined);

	const onMotion = (e: Event) => {
		const a = (e as DeviceMotionEvent).accelerationIncludingGravity;
		if (!a || a.x == null || a.y == null || a.z == null) return;
		const t = e.timeStamp;
		if (t - lastT < interval * 0.9) return;
		lastT = t;
		detector.push({ t, ax: a.x, ay: a.y, az: a.z });
	};

	return {
		subscribe: (cb) => detector.subscribe(cb),
		lock: (ms) => detector.lock(ms),
		anyTilt: (on) => detector.anyTilt(on),
		get lastPostureChangeAt() {
			return detector.lastPostureChangeAt;
		},
		start() {
			if (running || !target) return;
			running = true;
			lastT = -Infinity;
			detector.reset();
			target.addEventListener('devicemotion', onMotion);
		},
		stop() {
			if (!running) return;
			running = false;
			target?.removeEventListener('devicemotion', onMotion);
		},
		get running() {
			return running;
		}
	};
}

export interface FakePostureSource extends PostureSource, PostureTimed {
	set(p: Posture): void;
	readonly posture: Posture;
	readonly locks: number[];
	readonly locked: boolean;
}

/** Test double: emits on set(), honours lock(ms) with a manual clock via `now`. */
export function fakePostureSource(now: () => number = Date.now): FakePostureSource {
	let posture: Posture = 'hand';
	let lockUntil = -Infinity;
	let changedAt: number | null = null;
	const locks: number[] = [];
	const subs = new Set<(p: Posture) => void>();
	return {
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		lock(ms) {
			locks.push(ms);
			lockUntil = now() + ms;
		},
		set(p) {
			if (p === posture || now() < lockUntil) return;
			posture = p;
			changedAt = now();
			for (const cb of [...subs]) cb(p);
		},
		get posture() {
			return posture;
		},
		get lastPostureChangeAt() {
			return changedAt;
		},
		locks,
		get locked() {
			return now() < lockUntil;
		}
	};
}
