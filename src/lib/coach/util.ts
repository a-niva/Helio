export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

/** Deterministic content hash (two FNV-1a passes), base36. */
export function hash(...parts: unknown[]): string {
	const s = JSON.stringify(parts);
	let h1 = 0x811c9dc5;
	let h2 = 0x01000193 ^ 0xdeadbeef;
	for (let i = 0; i < s.length; i++) {
		const c = s.charCodeAt(i);
		h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
		h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
		h2 = (h2 ^ (h2 >>> 13)) >>> 0;
	}
	return h1.toString(36).padStart(7, '0') + h2.toString(36).padStart(7, '0');
}

export function clamp(x: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, x));
}

export function mean(xs: readonly number[]): number {
	return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function median(xs: readonly number[]): number {
	if (!xs.length) return 0;
	const s = [...xs].sort((a, b) => a - b);
	const m = s.length >> 1;
	return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function round(x: number, digits = 0): number {
	const f = 10 ** digits;
	return Math.round(x * f) / f;
}

/** Monday 00:00 UTC of the week containing `at`. */
export function weekStartOf(at: number): number {
	const d = Math.floor(at / DAY_MS);
	return (d - ((d + 3) % 7)) * DAY_MS;
}

export function wordCount(s: string): number {
	return s.trim().split(/\s+/).filter(Boolean).length;
}
