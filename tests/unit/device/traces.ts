import type { MotionSample } from '../../../src/lib/device/posture';

export function rng(seed: number) {
	let s = seed >>> 0;
	const next = () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	// Approximate gaussian
	const gauss = () => next() + next() + next() + next() - 2;
	return { next, gauss: () => gauss() * 1.73 };
}

export type Kind = 'still' | 'bench' | 'walk' | 'hold_tilted';
export const EXPECTED: Record<Kind, 'posed' | 'hand'> = {
	still: 'posed',
	bench: 'posed',
	walk: 'hand',
	hold_tilted: 'hand'
};

const G = 9.81;
const STEP = 100;

/** Gravity vector for a tilt (deg) about the x axis. */
function gravity(tiltDeg: number) {
	const a = (tiltDeg * Math.PI) / 180;
	return { x: 0, y: G * Math.sin(a), z: G * Math.cos(a) };
}

export function segment(kind: Kind, t0: number, durMs: number, r: ReturnType<typeof rng>) {
	const out: MotionSample[] = [];
	for (let t = 0; t < durMs; t += STEP) {
		let tilt: number;
		let n = 0.03;
		let ex = 0;
		let ez = 0;
		if (kind === 'bench') {
			n = 0.12;
			if (r.next() < 0.06) ez = (r.next() - 0.5) * 1.2;
			tilt = 2;
		} else if (kind === 'still') tilt = 3;
		else if (kind === 'walk') {
			tilt = 35;
			n = 0.5;
			ez = 3 * Math.sin((t / 1000) * 2 * Math.PI * 1.9);
			ex = 2 * Math.sin((t / 1000) * 2 * Math.PI * 0.95);
		} else {
			tilt = 50 + 5 * Math.sin(t / 700);
			n = 0.15;
		}
		const g = gravity(tilt);
		out.push({
			t: t0 + t,
			ax: g.x + ex + r.gauss() * n,
			ay: g.y + r.gauss() * n,
			az: g.z + ez + r.gauss() * n
		});
	}
	return out;
}

/** Picking the phone up: motion burst while tilting from flat to 50 deg over 400 ms, then held. */
export function pickup(t0: number, r: ReturnType<typeof rng>) {
	const out: MotionSample[] = [];
	for (let i = 0; i < 10; i++) {
		const tilt = Math.min(50, i * 14);
		const g = gravity(tilt);
		out.push({
			t: t0 + i * STEP,
			ax: g.x + r.gauss() * 1.0,
			ay: g.y + r.gauss() * 1.0,
			az: g.z + r.gauss() * 1.0
		});
	}
	return out;
}
