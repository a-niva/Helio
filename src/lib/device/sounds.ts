import type { SoundPlayer } from '../domain/device';
import type { SoundIdExt } from '../domain/ext-sounds';

export type SoundVolume = 'low' | 'medium' | 'high';

/** Relative gain per volume setting (Faible 0.4, Moyen 0.7, Fort 1.0). */
export const VOLUME_GAIN: Record<SoundVolume, number> = { low: 0.4, medium: 0.7, high: 1 };

export interface ToggleableSoundPlayer extends SoundPlayer {
	enabled: boolean;
	volume: SoundVolume;
	play(id: SoundIdExt): void;
}

type Note = {
	f: number;
	at: number;
	dur: number;
	gain: number;
	type?: OscillatorType;
	f2?: number;
};

const NOTES: Record<SoundIdExt, Note[]> = {
	keyword: [{ f: 140, f2: 90, at: 0, dur: 0.06, gain: 0.5, type: 'triangle' }],
	// Two rising clicks: unlike any other cue, short enough to end before the second rep.
	first_rep: [
		{ f: 988, at: 0, dur: 0.05, gain: 0.35, type: 'triangle' },
		{ f: 1976, at: 0.07, dur: 0.09, gain: 0.35, type: 'triangle' }
	],
	set_done: [
		{ f: 2200, f2: 700, at: 0, dur: 0.03, gain: 0.45, type: 'square' },
		{ f: 180, f2: 110, at: 0.01, dur: 0.07, gain: 0.5, type: 'triangle' }
	],
	not_understood: [
		{ f: 660, at: 0, dur: 0.09, gain: 0.25, type: 'sine' },
		{ f: 494, at: 0.11, dur: 0.12, gain: 0.25, type: 'sine' }
	],
	rest_tick: [{ f: 1320, at: 0, dur: 0.03, gain: 0.15, type: 'square' }],
	cancel: [{ f: 400, f2: 900, at: 0, dur: 0.14, gain: 0.25, type: 'sawtooth' }],
	rest_end: [
		{ f: 880, at: 0, dur: 0.12, gain: 0.35, type: 'square' },
		{ f: 1175, at: 0.16, dur: 0.16, gain: 0.35, type: 'square' }
	],
	hold_tick: [{ f: 880, at: 0, dur: 0.06, gain: 0.3, type: 'square' }],
	hold_end: [{ f: 1480, at: 0, dur: 0.25, gain: 0.35, type: 'square' }],
	record: [
		{ f: 110, f2: 60, at: 0, dur: 0.12, gain: 0.5, type: 'triangle' },
		{ f: 523, at: 0.1, dur: 0.5, gain: 0.2, type: 'sine' },
		{ f: 659, at: 0.1, dur: 0.5, gain: 0.2, type: 'sine' },
		{ f: 784, at: 0.1, dur: 0.5, gain: 0.2, type: 'sine' }
	]
};

let current: ToggleableSoundPlayer | undefined;

/** Plays on the sound player of the running session (kept in line with the Sons setting). */
export function playCurrent(id: SoundIdExt): void {
	current?.play(id);
}

export function createSoundPlayer(
	opts: {
		enabled?: boolean;
		volume?: SoundVolume;
		createContext?: () => AudioContext | null;
		register?: boolean;
	} = {}
): ToggleableSoundPlayer {
	let ctx: AudioContext | null = null;
	const create =
		opts.createContext ?? (() => (typeof AudioContext !== 'undefined' ? new AudioContext() : null));

	function getCtx(): AudioContext | null {
		if (!ctx) {
			try {
				ctx = create();
			} catch {
				ctx = null;
			}
		}
		if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
		return ctx;
	}

	if (typeof document !== 'undefined') {
		const unlock = () => {
			if (player.enabled) getCtx();
			for (const ev of ['pointerdown', 'keydown', 'touchstart'])
				document.removeEventListener(ev, unlock, true);
		};
		for (const ev of ['pointerdown', 'keydown', 'touchstart'])
			document.addEventListener(ev, unlock, true);
	}

	const player: ToggleableSoundPlayer = {
		enabled: opts.enabled ?? true,
		volume: opts.volume ?? 'medium',
		play(id) {
			if (!player.enabled) return;
			const c = getCtx();
			if (!c) return;
			const t0 = c.currentTime;
			const vol = VOLUME_GAIN[player.volume] ?? VOLUME_GAIN.medium;
			for (const n of NOTES[id]) {
				const osc = c.createOscillator();
				const g = c.createGain();
				osc.type = n.type ?? 'sine';
				const start = t0 + n.at;
				const peak = n.gain * vol;
				osc.frequency.setValueAtTime(n.f, start);
				if (n.f2) osc.frequency.exponentialRampToValueAtTime(n.f2, start + n.dur);
				g.gain.setValueAtTime(0.0001, start);
				g.gain.exponentialRampToValueAtTime(peak, start + 0.005);
				g.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
				osc.connect(g);
				g.connect(c.destination);
				osc.start(start);
				osc.stop(start + n.dur + 0.02);
			}
		}
	};
	if (opts.register ?? true) current = player;
	return player;
}
