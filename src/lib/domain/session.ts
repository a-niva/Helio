import type { ProgressionRung, SetMode } from './catalog';

/** External load of one set. Weights in kg. */
export type Load =
  | { kind: 'none' }
  | { kind: 'implement'; kg: number; count: 1 | 2 } // kg = weight of ONE dumbbell/kettlebell
  | { kind: 'barbell'; totalKg: number }
  | { kind: 'band'; levelId: string }
  | { kind: 'added'; kg: number }; // added to bodyweight

/** How a set value was entered. A voice-announced total weighs less in estimations. */
export type SetChannel = 'tap' | 'voice_counted' | 'voice_announced';

export type Side = 'left' | 'right' | 'both';

export type Readiness = 'fresh' | 'normal' | 'tired';

export type SessionFeeling = 'easy' | 'ok' | 'hard';

export type ValueSource = 'coach' | 'user' | 'last_time';

export interface Tempo {
  eccentricS: number; // lowering duration, 0 = free
  pauseS: number; // pause at the hardest point, 0 = none
}

export const FREE_TEMPO: Tempo = { eccentricS: 0, pauseS: 0 };

export interface PlannedSet {
  index: number; // 0-based within the block
  mode: SetMode;
  load: Load;
  repsMin: number | null; // target range (null for isometric)
  repsMax: number | null;
  plannedReps: number | null; // value pre-filled on the set screen
  holdS: number | null; // isometric target
  tempo: Tempo;
  rirTarget: number | null;
  source: ValueSource;
  suggestionId: string | null;
}

export interface ExerciseBlock {
  blockId: string;
  exerciseId: string;
  sets: PlannedSet[];
  restS: number;
  supersetWith: string | null; // blockId of the paired block
  rung: ProgressionRung;
}

export interface SessionPlan {
  sessionId: string;
  name: string; // e.g. "Full body A"
  blocks: ExerciseBlock[];
  estimatedMin: number;
  /** Plain-sentence checks shown on Préparer (never a score). */
  checks: string[];
}

/** Values actually performed. */
export interface SetResult {
  mode: SetMode;
  load: Load;
  reps: number | null;
  holdS: number | null;
  rir: number | null;
  tempo: Tempo;
  side: Side;
}

export type SwapReason = 'no_equipment' | 'pain' | 'not_today' | 'too_hard' | 'other';

export type BodyZone =
  | 'shoulder'
  | 'elbow'
  | 'wrist'
  | 'lower_back'
  | 'upper_back'
  | 'neck'
  | 'hip'
  | 'knee'
  | 'ankle'
  | 'other';

export type Goal = 'strength' | 'hypertrophy' | 'fitness';
export type Experience = 'beginner' | 'intermediate' | 'advanced';

export interface Profile {
  goal: Goal;
  experience: Experience;
  sessionsPerWeek: number; // 1..6
  sessionMinutes: number;
  bodyKg: number | null;
}
