import type { PersonalMapping, VoiceEngineId } from './voice';

/** All settings. Defaults follow spec/07-engagement-reglages.md (bold values). */
export interface Settings {
  coach: {
    autonomy: 'logbook' | 'coach' | 'pilot';
    progression: 'cautious' | 'standard' | 'ambitious';
    loadStrategy: 'fixed' | 'variable';
    askRir: 'always' | 'loaded_only' | 'never';
    deloads: 'auto' | 'proposed' | 'never';
  };
  voice: {
    enabled: boolean;
    engine: Exclude<VoiceEngineId, 'fake'>;
    countingHint: 'each_rep' | 'total_only';
    nextSetAnnouncement: 'voice' | 'sound' | 'none';
    personalMappings: PersonalMapping[];
    log: boolean;
  };
  session: {
    rest: 'learned' | 'fixed';
    fixedRestS: number;
    autoAdvance: boolean;
    autoPosture: boolean;
    holdCountdownS: 0 | 3 | 5;
    loadDisplay: 'per_implement' | 'total';
  };
  feedback: { sounds: boolean; haptics: boolean };
  engagement: { weeklyGoal: number; reminders: boolean; reminderHour: number | null };
  display: { counterSize: 'large' | 'huge'; hand: 'left' | 'right'; unit: 'kg' | 'lb' };
  data: { lastExportAt: number | null };
}

export const DEFAULT_SETTINGS: Settings = {
  coach: {
    autonomy: 'coach',
    progression: 'standard',
    loadStrategy: 'fixed',
    askRir: 'loaded_only',
    deloads: 'proposed'
  },
  voice: {
    enabled: true,
    engine: 'vosk',
    countingHint: 'each_rep',
    nextSetAnnouncement: 'voice',
    personalMappings: [],
    log: false
  },
  session: {
    rest: 'learned',
    fixedRestS: 90,
    autoAdvance: true,
    autoPosture: true,
    holdCountdownS: 3,
    loadDisplay: 'per_implement'
  },
  feedback: { sounds: true, haptics: true },
  engagement: { weeklyGoal: 3, reminders: false, reminderHour: null },
  display: { counterSize: 'huge', hand: 'right', unit: 'kg' },
  data: { lastExportAt: null }
};
