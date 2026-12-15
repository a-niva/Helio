import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../src/lib/domain/settings';
import { createHaptics, HAPTIC_PATTERNS } from '../../../src/lib/device/haptics';
import { createSoundPlayer } from '../../../src/lib/device/sounds';
import { browserWakeLock } from '../../../src/lib/device/wakelock';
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
		createGain: vi.fn(() => ({
			gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
			connect: vi.fn()
		}))
	};
	return { ctx, created };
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
		expect(vibrate).toHaveBeenCalledWith([30, 40, 30, 40, 120]);
		expect(HAPTIC_PATTERNS.tap).toBe(10);
		h.enabled = false;
		h.pulse('tap');
		expect(vibrate).toHaveBeenCalledTimes(1);
	});
});

describe('sounds', () => {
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
		sentinels[0].fire(); // browser drops it when the page is hidden
		expect(w.held).toBe(false);
		doc.visibilityState = 'visible';
		doc.dispatchEvent(new Event('visibilitychange'));
		await vi.waitFor(() => expect(w.held).toBe(true));
		expect(request).toHaveBeenCalledTimes(2);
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
			feedback: { sounds: false, haptics: false }
		});
		expect(d.posture).toBeNull();
		expect(d.sounds.enabled).toBe(false);
		expect(d.haptics.enabled).toBe(false);
		expect(createDevice(DEFAULT_SETTINGS).posture).not.toBeNull();
	});
});
