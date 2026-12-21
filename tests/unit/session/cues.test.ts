import { describe, expect, it } from 'vitest';
import type { HelioEvent } from '$lib/domain';
import { DEFAULT_AUDIO_PREFS } from '$lib/domain/ext-cues';
import { audioPrefs, dueCue, type CueState } from '$lib/session/cues';

const ON = DEFAULT_AUDIO_PREFS.cue;
const none = new Set<string>();
const base: CueState = { paused: false, rest: null, next: null, hold: null, sideSwitch: null };
const rest = (totalS: number, remainingS: number): CueState => ({
	...base,
	rest: { key: 'e1', totalS, remainingS }
});
const setting = (key: string, value: unknown, i = 0): HelioEvent =>
	({ id: `s${i}`, at: i, v: 1, type: 'SettingChanged', payload: { key, value } }) as HelioEvent;

describe('audioPrefs', () => {
	it('defaults: every cue on, not silent', () => {
		expect(audioPrefs([])).toEqual(DEFAULT_AUDIO_PREFS);
	});

	it('reads the last value of each key and ignores the rest', () => {
		const events = [
			setting('feedback.silent', true, 1),
			setting('voice.cue.holdMarks', false, 2),
			setting('voice.cue.unknown', false, 3),
			setting('voice.cue.sideSwitch', 'no', 4),
			setting('feedback.silent', false, 5)
		];
		const p = audioPrefs(events);
		expect(p.silent).toBe(false);
		expect(p.cue.holdMarks).toBe(false);
		expect(p.cue.sideSwitch).toBe(true);
		expect(audioPrefs(events)).toBe(p); // cached per journal array
	});
});

describe('dueCue', () => {
	it('« Dix secondes » at 10 s left, only on rests of 30 s or more', () => {
		expect(dueCue(rest(90, 11), ON, none)).toBeNull();
		expect(dueCue(rest(90, 10), ON, none)).toMatchObject({ text: 'Dix secondes', keepMic: false });
		expect(dueCue(rest(20, 10), ON, none)).toBeNull();
		expect(dueCue(rest(90, 10), ON, new Set(['rest10:e1']))).toBeNull();
		expect(dueCue(rest(90, 10), { ...ON, restCountdown: false }, none)).toBeNull();
	});

	it('the next exercise after the correction window, if the rest goes on', () => {
		const s = (elapsed: number, total = 120) => ({
			...rest(total, total - elapsed),
			next: { name: 'Rowing', kg: 20 }
		});
		expect(dueCue(s(5), ON, none)).toBeNull(); // « non 7 » may come now
		expect(dueCue(s(12), ON, none)?.text).toBe('Ensuite\u00a0: Rowing, 20 kilos');
		// 10 s left: too late for the exercise, « Dix secondes » instead
		expect(dueCue(s(20, 30), ON, none)?.id).toBe('restCountdown');
		expect(dueCue(s(20, 30), { ...ON, restCountdown: false }, none)).toBeNull();
		expect(dueCue({ ...s(12), next: { name: 'Gainage', kg: null } }, ON, none)?.text).toBe(
			'Ensuite\u00a0: Gainage'
		);
	});

	it('hold marks keep the mic open: « Moitié », then the last five seconds', () => {
		const hold = (elapsedS: number, targetS = 40): CueState => ({
			...base,
			hold: { key: 'h', elapsedS, targetS }
		});
		expect(dueCue(hold(10), ON, none)).toBeNull();
		expect(dueCue(hold(20), ON, none)).toMatchObject({ text: 'Moitié', keepMic: true });
		expect(dueCue(hold(35), ON, none)?.text).toBe('Cinq');
		expect(dueCue(hold(39.5), ON, none)?.text).toBe('Un');
		expect(dueCue(hold(40), ON, none)).toBeNull();
		expect(dueCue(hold(5, 15), ON, none)).toBeNull(); // no « Moitié » under 20 s
		expect(dueCue(hold(3, 8), ON, none)).toBeNull(); // no count under 10 s
	});

	it('the change of side, and nothing while paused', () => {
		expect(dueCue({ ...base, sideSwitch: 'b:1' }, ON, none)?.text).toBe('Côté droit');
		expect(dueCue({ ...base, sideSwitch: 'b:1', paused: true }, ON, none)).toBeNull();
		expect(dueCue({ ...rest(90, 10), paused: true }, ON, none)).toBeNull();
	});
});
