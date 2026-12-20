import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/lib/domain/settings';
import {
	createHaptics,
	HAPTIC_PATTERNS,
	STEPPER_MIN_INTERVAL_MS
} from '../../../src/lib/device/haptics';
import { createSoundPlayer, VOLUME_GAIN } from '../../../src/lib/device/sounds';
import { browserWakeLock, WAKE_RETRY_MS } from '../../../src/lib/device/wakelock';
import { requestPersistentStorage } from '../../../src/lib/device/storage';
import { createSpeaker } from '../../../src/lib/device/speaker';
import { createDevice } from '../../../src/lib/device';

afterEach(() => vi.unstubAllGlobals());

function fakeCtx() {
	const osc = () => ({
		type: '',
		frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
		connect: vi.fn(),
		start: vi.fn(),
		stop: vi.fn()
	});
	const created: ReturnType<typeof osc>[] = [];
	const gains: { gain: { exponentialRampToValueAtTime: ReturnType<typeof vi.fn> } }[] = [];
	const ctx = {
		state: 'suspended',
		currentTime: 0,
		destination: {},
		resume: vi.fn(() => Promise.resolve()),
		createOscillator: vi.fn(() => {
			const o = osc();
			created.push(o);
			return o;
		}),
		createGain: vi.fn(() => {
			const g = {
				gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
				connect: vi.fn()
			};
			gains.push(g);
			return g;
		})
	};
	return { ctx, created, gains };
}

describe('haptics', () => {
	it('is a silent no-op without the API', () => {
		vi.stubGlobal('navigator', {});
		expect(() => createHaptics().pulse('tap')).not.toThrow();
	});
	it('vibrates with the spec patterns and respects enabled', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		const h = createHaptics();
		h.pulse('record');
		expect(vibrate).toHaveBeenCalledWith([40, 40, 80, 40, 120]);
		expect(HAPTIC_PATTERNS.tap).toBe(10);
		h.enabled = false;
		h.pulse('tap');
		expect(vibrate).toHaveBeenCalledTimes(1);
	});
});

describe('haptic language (M-15)', () => {
	it('uses the v3 patterns', () => {
		expect(HAPTIC_PATTERNS.validate).toBe(20);
		expect(HAPTIC_PATTERNS.hold_end).toBe(20);
		expect(HAPTIC_PATTERNS.slider).toBe(8);
		expect(HAPTIC_PATTERNS.stepper).toBe(8);
		expect(HAPTIC_PATTERNS.cancel).toBe(10);
		const rest = HAPTIC_PATTERNS.rest_end as number[];
		expect([rest[0], rest[2]]).toEqual([60, 60]);
		const refused = HAPTIC_PATTERNS.refused as number[];
		expect([refused[0], refused[2]]).toEqual([30, 30]);
		const rec = HAPTIC_PATTERNS.record as number[];
		expect([rec[0], rec[2], rec[4]]).toEqual([40, 80, 120]);
	});
	it('scenario 8-2: 20 stepper pulses in 500 ms vibrate at most 7 times', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		let t = 1000;
		const h = createHaptics({ now: () => t });
		for (let i = 0; i < 20; i++) {
			h.pulse('stepper');
			t += 25;
		}
		expect(vibrate.mock.calls.length).toBeLessThanOrEqual(7);
		expect(vibrate.mock.calls.length).toBeGreaterThan(0);
		expect(vibrate).toHaveBeenCalledWith(8);
	});
	it('spaces stepper pulses by at least 80 ms and does not limit other patterns', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		let t = 0;
		const h = createHaptics({ now: () => t });
		h.pulse('stepper');
		t = STEPPER_MIN_INTERVAL_MS - 1;
		h.pulse('stepper');
		h.pulse('slider');
		h.pulse('slider');
		t = STEPPER_MIN_INTERVAL_MS;
		h.pulse('stepper');
		expect(vibrate).toHaveBeenCalledTimes(4);
	});
});

describe('sounds', () => {
	it('scenario 8-3: volume maps to 0.4 / 0.7 / 1.0 and scales every note', () => {
		expect(VOLUME_GAIN).toEqual({ low: 0.4, medium: 0.7, high: 1 });
		const peaks = (volume?: 'low' | 'medium' | 'high') => {
			const { ctx, gains } = fakeCtx();
			const p = createSoundPlayer({ volume, createContext: () => ctx as unknown as AudioContext });
			p.play('rest_end');
			return gains.map((g) => g.gain.exponentialRampToValueAtTime.mock.calls[0][0] as number);
		};
		const full = peaks('high');
		expect(full).toHaveLength(2);
		expect(peaks('low')).toEqual(full.map((g) => g * 0.4));
		expect(peaks()).toEqual(full.map((g) => g * 0.7));
	});
	it('applies a volume change on the next play', () => {
		const { ctx, gains } = fakeCtx();
		const p = createSoundPlayer({ createContext: () => ctx as unknown as AudioContext });
		p.volume = 'low';
		p.play('keyword');
		expect(gains[0].gain.exponentialRampToValueAtTime.mock.calls[0][0]).toBeCloseTo(0.5 * 0.4);
	});
	it('plays at least one note for every v3 sound', () => {
		const ids = [
			'keyword',
			'set_done',
			'not_understood',
			'rest_tick',
			'rest_end',
			'hold_tick',
			'hold_end',
			'record',
			'cancel'
		] as const;
		for (const id of ids) {
			const { ctx, created } = fakeCtx();
			createSoundPlayer({ createContext: () => ctx as unknown as AudioContext }).play(id);
			expect(created.length, id).toBeGreaterThan(0);
		}
	});
	it('is a silent no-op without AudioContext', () => {
		expect(() => createSoundPlayer().play('keyword')).not.toThrow();
	});
	it('creates the context lazily, resumes it, and respects enabled', () => {
		const { ctx, created } = fakeCtx();
		const create = vi.fn(() => ctx as unknown as AudioContext);
		const p = createSoundPlayer({ enabled: false, createContext: create });
		p.play('rest_end');
		expect(create).not.toHaveBeenCalled();
		p.enabled = true;
		p.play('rest_end');
		expect(create).toHaveBeenCalledTimes(1);
		expect(ctx.resume).toHaveBeenCalled();
		expect(created).toHaveLength(2);
		p.play('record');
		expect(create).toHaveBeenCalledTimes(1);
	});
});

describe('wake lock', () => {
	function setup(supported = true) {
		const doc = new EventTarget() as EventTarget & { visibilityState: string };
		doc.visibilityState = 'visible';
		const sentinels: { release: ReturnType<typeof vi.fn>; fire: () => void }[] = [];
		const request = vi.fn(async () => {
			const et = new EventTarget();
			const s = {
				addEventListener: et.addEventListener.bind(et),
				release: vi.fn(async () => {}),
				fire: () => et.dispatchEvent(new Event('release'))
			};
			sentinels.push(s);
			return s;
		});
		vi.stubGlobal('document', doc);
		vi.stubGlobal('navigator', supported ? { wakeLock: { request } } : {});
		return { doc, request, sentinels };
	}

	it('re-requests on visibilitychange when wanted and lost', async () => {
		const { doc, request, sentinels } = setup();
		const w = browserWakeLock();
		await w.acquire();
		expect(w.held).toBe(true);
		doc.visibilityState = 'hidden';
		sentinels[0].fire(); // browser drops it when the page is hidden
		expect(w.held).toBe(false);
		doc.visibilityState = 'visible';
		doc.dispatchEvent(new Event('visibilitychange'));
		await vi.waitFor(() => expect(w.held).toBe(true));
		expect(request).toHaveBeenCalledTimes(2);
	});

	it('asks again when the system drops it while the page stays visible', async () => {
		vi.useFakeTimers();
		const { request, sentinels } = setup();
		const w = browserWakeLock();
		await w.acquire();
		sentinels[0].fire(); // battery saver, system overlay…
		expect(w.held).toBe(false);
		await vi.advanceTimersByTimeAsync(WAKE_RETRY_MS);
		expect(request).toHaveBeenCalledTimes(2);
		expect(w.held).toBe(true);
		vi.useRealTimers();
	});

	it('does not re-request after release()', async () => {
		const { doc, request } = setup();
		const w = browserWakeLock();
		await w.acquire();
		await w.release();
		expect(w.held).toBe(false);
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(request).toHaveBeenCalledTimes(1);
	});

	it('is a no-op without the API', async () => {
		setup(false);
		const w = browserWakeLock();
		await expect(w.acquire()).resolves.toBeUndefined();
		expect(w.held).toBe(false);
	});
});

describe('storage', () => {
	it('returns false without the API and the persist result otherwise', async () => {
		vi.stubGlobal('navigator', {});
		expect(await requestPersistentStorage()).toBe(false);
		vi.stubGlobal('navigator', { storage: { persist: vi.fn(async () => true) } });
		expect(await requestPersistentStorage()).toBe(true);
	});
});

describe('speaker', () => {
	it('resolves immediately without speechSynthesis', async () => {
		await expect(createSpeaker().say('Salut')).resolves.toBeUndefined();
	});
	it('exposes speaking and notifies changes', async () => {
		let utter: { onend?: () => void; lang?: string; voice?: unknown } | undefined;
		vi.stubGlobal(
			'SpeechSynthesisUtterance',
			class {
				lang = '';
				rate = 1;
				voice: unknown = null;
				onend?: () => void;
				onerror?: () => void;
				constructor(public text: string) {}
			}
		);
		vi.stubGlobal('speechSynthesis', {
			getVoices: () => [{ lang: 'en-US' }, { lang: 'fr-FR', name: 'fr' }],
			speak: vi.fn((u: typeof utter) => {
				utter = u;
			})
		});
		const s = createSpeaker();
		const changes: boolean[] = [];
		s.onSpeakingChange((v) => changes.push(v));
		const p = s.say('Série suivante');
		expect(s.speaking).toBe(true);
		expect(utter?.lang).toBe('fr-FR');
		expect(utter?.voice).toEqual({ lang: 'fr-FR', name: 'fr' });
		utter?.onend?.();
		await p;
		expect(s.speaking).toBe(false);
		expect(changes).toEqual([true, false]);
	});
});

describe('createDevice', () => {
	it('follows settings', () => {
		const d = createDevice({
			...DEFAULT_SETTINGS,
			session: { ...DEFAULT_SETTINGS.session, autoPosture: false },
			feedback: { sounds: false, haptics: false, volume: 'medium' }
		});
		expect(d.posture).toBeNull();
		expect(d.sounds.enabled).toBe(false);
		expect(d.haptics.enabled).toBe(false);
		expect(createDevice(DEFAULT_SETTINGS).posture).not.toBeNull();
		expect(createDevice(DEFAULT_SETTINGS).sounds.volume).toBe('medium');
	});
});
