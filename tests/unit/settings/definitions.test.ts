import 'fake-indexeddb/auto';
import { DEFAULT_AUDIO_PREFS } from '$lib/domain/ext-cues';
import { beforeEach, describe, expect, it } from 'vitest';
import { createJournal, currentSettings, HelioDB } from '$lib/db';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { LEXICON_RULES } from '$lib/ui/strings.fr';
import {
	SETTING_GROUPS,
	changeSetting,
	isValidSetting,
	needsOnboarding,
	preferredDays,
	settingAt,
	settingRows
} from '$lib/settings';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsWord = (text: string, word: string) =>
	new RegExp(`(^|[^\\p{L}])${escapeRe(word)}($|[^\\p{L}])`, 'iu').test(text);

let n = 0;
let db: HelioDB;
beforeEach(async () => {
	db = new HelioDB(`settings-${n++}`);
	await db.open();
});

function leaves(obj: Record<string, unknown>, prefix = ''): string[] {
	return Object.entries(obj).flatMap(([k, v]) =>
		typeof v === 'object' && v !== null && !Array.isArray(v)
			? leaves(v as Record<string, unknown>, `${prefix}${k}.`)
			: [`${prefix}${k}`]
	);
}

describe('definitions', () => {
	it('cover every setting of the spec table', () => {
		const handled = new Set<string>(settingRows().map((r) => r.key));
		// Edited elsewhere: learned words (S20), export date (S19 Données), reminder hour (not exposed).
		const elsewhere = new Set([
			'voice.personalMappings',
			'data.lastExportAt',
			'engagement.reminderHour'
		]);
		for (const key of leaves(DEFAULT_SETTINGS as unknown as Record<string, unknown>))
			expect(handled.has(key) || elsewhere.has(key), key).toBe(true);
	});

	it('only reference real settings and offer the default value', () => {
		for (const r of settingRows()) {
			// Extensions (ext-l8, ext-cues): not in the frozen Settings, read with their own defaults.
			const withExt = {
				...DEFAULT_SETTINGS,
				session: { ...DEFAULT_SETTINGS.session, notify: false },
				voice: { ...DEFAULT_SETTINGS.voice, cue: DEFAULT_AUDIO_PREFS.cue },
				feedback: { ...DEFAULT_SETTINGS.feedback, silent: DEFAULT_AUDIO_PREFS.silent }
			};
			const def = settingAt(withExt, r.key);
			expect(def, r.key).not.toBeUndefined();
			if (r.kind === 'choice')
				expect(
					r.options.map((o) => o.value),
					r.key
				).toContain(def);
			if (r.kind === 'toggle') expect(typeof def).toBe('boolean');
			if (r.kind === 'stepper') expect(def).toBeGreaterThanOrEqual(r.min);
		}
	});

	it('use no forbidden word', () => {
		const texts = SETTING_GROUPS.flatMap((g) => [
			g.label,
			...g.rows.flatMap((r) => ('label' in r ? [r.label] : []))
		]);
		for (const t of texts)
			for (const w of LEXICON_RULES.forbidden)
				expect(containsWord(t, w), `${t} / ${w}`).toBe(false);
	});

	it('validate values', () => {
		expect(isValidSetting('display.counterSize', 'large')).toBe(true);
		expect(isValidSetting('display.counterSize', 'tiny')).toBe(false);
		expect(isValidSetting('engagement.weeklyGoal', 7)).toBe(false);
		expect(isValidSetting('feedback.sounds', 'yes')).toBe(false);
		expect(isValidSetting('unknown.key', 1)).toBe(false);
		expect(isValidSetting('voice.personalMappings', [{ word: 'cette', n: 7 }])).toBe(true);
	});
});

describe('changeSetting', () => {
	it('writes one SettingChanged event, visible in the settings view', async () => {
		const j = createJournal(db);
		expect(await changeSetting(j, DEFAULT_SETTINGS, 'feedback.volume', 'low')).toBe(true);
		const events = await j.allEvents();
		expect(events).toHaveLength(1);
		expect(events[0].type).toBe('SettingChanged');
		expect(events[0].payload).toEqual({ key: 'feedback.volume', value: 'low' });
		expect(currentSettings(events).feedback.volume).toBe('low');
	});

	it('writes nothing for an unchanged or invalid value', async () => {
		const j = createJournal(db);
		expect(await changeSetting(j, DEFAULT_SETTINGS, 'feedback.volume', 'medium')).toBe(false);
		expect(await changeSetting(j, DEFAULT_SETTINGS, 'feedback.volume', 'loud')).toBe(false);
		expect(await j.allEvents()).toHaveLength(0);
	});

	it('keeps the last value of a repeated change', async () => {
		const j = createJournal(db);
		await changeSetting(j, DEFAULT_SETTINGS, 'display.counterSize', 'large');
		const s1 = currentSettings(await j.allEvents());
		await changeSetting(j, s1, 'display.counterSize', 'huge');
		expect(currentSettings(await j.allEvents()).display.counterSize).toBe('huge');
	});
});

describe('profile helpers', () => {
	it('needsOnboarding turns false once a profile exists', async () => {
		const j = createJournal(db);
		expect(needsOnboarding(await j.allEvents())).toBe(true);
		await j.append({
			type: 'ProfileSet',
			payload: {
				profile: {
					goal: 'fitness',
					experience: 'beginner',
					sessionsPerWeek: 3,
					sessionMinutes: 45,
					bodyKg: null
				}
			}
		});
		expect(needsOnboarding(await j.allEvents())).toBe(false);
	});

	it('preferredDays reads the latest valid value', async () => {
		const j = createJournal(db);
		expect(preferredDays(await j.allEvents())).toBeNull();
		await j.append({ type: 'SettingChanged', payload: { key: 'engagement.days', value: [0, 3] } });
		await j.append({ type: 'SettingChanged', payload: { key: 'engagement.days', value: 'x' } });
		expect(preferredDays(await j.allEvents())).toEqual([0, 3]);
	});
});
