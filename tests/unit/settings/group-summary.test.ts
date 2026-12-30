import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '$lib/domain';
import { groupSummary } from '$lib/settings';

const s = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

describe('groupSummary', () => {
	it('summarises the defaults', () => {
		expect(groupSummary('affichage', s(), 'dark')).toBe('Sombre · chiffres énormes');
		expect(groupSummary('voix', s(), 'dark')).toBe('Voix active');
		expect(groupSummary('sons', s(), 'dark')).toBe('Sons moyens · vibrations actives');
		expect(groupSummary('seance', s(), 'dark')).toBe('Repos appris · enchaînement manuel');
		expect(groupSummary('coach', s(), 'dark')).toBe('Progression standard');
		expect(groupSummary('engagement', s(), 'dark')).toBe('3 séances par semaine · rappels coupés');
	});
	it('follows the current values', () => {
		const t = s({
			voice: { ...DEFAULT_SETTINGS.voice, enabled: false },
			feedback: { sounds: false, haptics: false, volume: 'low' },
			session: { ...DEFAULT_SETTINGS.session, rest: 'fixed', fixedRestS: 60 },
			engagement: { weeklyGoal: 1, reminders: true, reminderHour: null }
		});
		expect(groupSummary('voix', t, 'light')).toBe('Voix coupée');
		expect(groupSummary('sons', t, 'light')).toBe('Sons et vibrations coupés');
		expect(groupSummary('seance', t, 'light')).toContain('Repos 60 s');
		expect(groupSummary('engagement', t, 'light')).toBe('1 séance par semaine · rappels actifs');
		expect(groupSummary('affichage', t, 'light')).toContain('Clair');
	});
});

describe('groupSummary of Voix', () => {
	const summary = (
		mic: 'on' | 'off' | 'blocked',
		engine: 'vosk' | 'webspeech' | null,
		wanted: 'vosk' | 'webspeech' = 'vosk'
	) => {
		const settings = structuredClone(DEFAULT_SETTINGS);
		settings.voice.engine = wanted;
		return groupSummary('voix', settings, 'dark', undefined, { mic, engine });
	};

	it('tells what keeps the voice from listening', () => {
		expect(summary('off', 'vosk')).toBe('Micro non activé');
		expect(summary('blocked', 'vosk')).toBe('Micro refusé');
		expect(summary('on', null)).toBe('Modèle hors ligne absent');
		expect(summary('on', null, 'webspeech')).toBe('Voix indisponible ici');
	});

	it('names the engine really used', () => {
		expect(summary('on', 'vosk')).toBe('Voix active · moteur hors ligne');
		expect(summary('on', 'webspeech')).toBe('Modèle hors ligne absent · voix du navigateur');
		expect(summary('on', 'webspeech', 'webspeech')).toBe('Voix active · moteur navigateur');
		expect(summary('on', 'vosk', 'webspeech')).toBe('Voix active · moteur hors ligne');
	});
});
