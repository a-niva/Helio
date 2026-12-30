import type { Settings } from '$lib/domain';
import type { MicStatus } from '$lib/voice/mic';
import { CUE_IDS, DEFAULT_AUDIO_PREFS, type AudioPrefs } from '$lib/domain/ext-cues';

const THEME_LABEL: Record<string, string> = { dark: 'Sombre', light: 'Clair', system: 'Système' };
const AUTONOMY: Record<Settings['coach']['autonomy'], string> = {
	logbook: 'Carnet',
	coach: 'Coach',
	pilot: 'Pilote'
};
const PROGRESSION: Record<Settings['coach']['progression'], string> = {
	cautious: 'prudente',
	standard: 'standard',
	ambitious: 'ambitieuse'
};
const VOLUME: Record<Settings['feedback']['volume'], string> = {
	low: 'faibles',
	medium: 'moyens',
	high: 'forts'
};

/** What the Voix line needs to know beyond the settings. */
export interface VoiceState {
	mic: MicStatus;
	/** The engine that would listen now; null when none can. */
	engine: 'vosk' | 'webspeech' | null;
}

function voiceSummary(wanted: Settings['voice']['engine'], v: VoiceState): string {
	const modelMissing = wanted === 'vosk' && v.engine !== 'vosk';
	if (v.engine === null) return modelMissing ? 'Modèle hors ligne absent' : 'Voix indisponible ici';
	if (v.mic === 'blocked') return 'Micro refusé';
	if (v.mic === 'off') return 'Micro non activé';
	if (modelMissing) return 'Modèle hors ligne absent · voix du navigateur';
	return `Voix active · moteur ${v.engine === 'vosk' ? 'hors ligne' : 'navigateur'}`;
}

/** Short French summary of the current values of a Réglages group (accordion sub-line). */
export function groupSummary(
	id: string,
	s: Settings,
	theme: string,
	audio: AudioPrefs = DEFAULT_AUDIO_PREFS,
	voice?: VoiceState
): string {
	switch (id) {
		case 'annonces': {
			if (audio.silent) return 'Coupées par le mode silencieux';
			const total = CUE_IDS.length + 1;
			const n =
				CUE_IDS.filter((c) => audio.cue[c]).length +
				(s.voice.nextSetAnnouncement === 'voice' ? 1 : 0);
			return n === 0 ? 'Aucune annonce' : `${n} sur ${total} actives`;
		}
		case 'affichage':
			return `${THEME_LABEL[theme] ?? 'Sombre'} · chiffres ${s.display.counterSize === 'huge' ? 'énormes' : 'grands'}`;
		case 'voix':
			if (!s.voice.enabled) return 'Voix coupée';
			// not read yet: say no more than what the setting says
			return voice ? voiceSummary(s.voice.engine, voice) : 'Voix active';
		case 'sons': {
			if (audio.silent)
				return `Mode silencieux · vibrations ${s.feedback.haptics ? 'actives' : 'coupées'}`;
			if (!s.feedback.sounds && !s.feedback.haptics) return 'Sons et vibrations coupés';
			const sounds = s.feedback.sounds ? `Sons ${VOLUME[s.feedback.volume]}` : 'Sons coupés';
			return `${sounds} · vibrations ${s.feedback.haptics ? 'actives' : 'coupées'}`;
		}
		case 'seance':
			return `${s.session.rest === 'fixed' ? `Repos ${s.session.fixedRestS} s` : 'Repos appris'} · ${
				s.session.autoAdvance ? 'enchaîne tout seul' : 'enchaînement manuel'
			}`;
		case 'coach': {
			const progression = PROGRESSION[s.coach.progression];
			// « Coach » alone would only repeat the title of the group
			return s.coach.autonomy === 'coach'
				? `Progression ${progression}`
				: `${AUTONOMY[s.coach.autonomy]} · progression ${progression}`;
		}
		case 'engagement': {
			const n = s.engagement.weeklyGoal;
			return `${n} ${n > 1 ? 'séances' : 'séance'} par semaine · rappels ${
				s.engagement.reminders ? 'actifs' : 'coupés'
			}`;
		}
		default:
			return '';
	}
}
