import type { Equipment } from './catalog';
import type { Suggestion } from './coach';
import type {
  BodyZone,
  Profile,
  Readiness,
  SessionFeeling,
  SessionPlan,
  SetChannel,
  SetResult,
  SwapReason
} from './session';

/**
 * Append-only journal. Every state of the app is derived from these events.
 * Never mutate or delete an event: corrections and undos are new events.
 */

export const EVENT_SCHEMA_VERSION = 1;

interface Base<T extends string, P> {
  id: string; // crypto.randomUUID()
  at: number; // epoch ms
  v: typeof EVENT_SCHEMA_VERSION;
  type: T;
  payload: P;
}

export type ProfileSet = Base<'ProfileSet', { profile: Profile }>;
export type EquipmentChanged = Base<'EquipmentChanged', { equipment: Equipment }>;
export type SettingChanged = Base<'SettingChanged', { key: string; value: unknown }>;

export type SessionStarted = Base<
  'SessionStarted',
  { sessionId: string; plan: SessionPlan; readiness: Readiness | null }
>;
export type SessionEnded = Base<
  'SessionEnded',
  { sessionId: string; feeling: SessionFeeling | null }
>;
export type SessionAbandoned = Base<'SessionAbandoned', { sessionId: string }>;

export type SetLogged = Base<
  'SetLogged',
  {
    sessionId: string;
    blockId: string;
    exerciseId: string;
    setIndex: number;
    result: SetResult;
    channel: SetChannel;
    /** Numbers filled in by the voice counter (missed words), for diagnostics. */
    voiceFilled: number[];
  }
>;
/** Patch of a logged set. `setEventId` is the id of the SetLogged event. */
export type SetCorrected = Base<
  'SetCorrected',
  { setEventId: string; patch: Partial<SetResult>; channel: SetChannel }
>;
export type SetUndone = Base<'SetUndone', { setEventId: string; channel: SetChannel }>;

export type RestEnded = Base<
  'RestEnded',
  { sessionId: string; afterSetEventId: string; plannedS: number; actualS: number; skipped: boolean }
>;

export type ExerciseSwapped = Base<
  'ExerciseSwapped',
  { sessionId: string; blockId: string; fromId: string; toId: string; reason: SwapReason | null }
>;
export type ExerciseSkipped = Base<
  'ExerciseSkipped',
  { sessionId: string; blockId: string; reason: SwapReason | null }
>;
export type BlockAdded = Base<
  'BlockAdded',
  { sessionId: string; block: SessionPlan['blocks'][number]; afterBlockId: string | null }
>;

export type CautionReported = Base<'CautionReported', { zone: BodyZone; exerciseId: string | null }>;

export type SuggestionShown = Base<'SuggestionShown', { suggestion: Suggestion }>;
export type SuggestionResolved = Base<
  'SuggestionResolved',
  { suggestionId: string; outcome: 'accepted' | 'modified' | 'refused'; finalValue: unknown }
>;
/** "Ne plus ajuster cet exercice" and its reversal. */
export type CoachOverride = Base<'CoachOverride', { exerciseId: string; locked: boolean }>;
export type DeloadDecision = Base<
  'DeloadDecision',
  { weekStart: number; decision: 'accepted' | 'refused' | 'postponed' }
>;

export type HelioEvent =
  | ProfileSet
  | EquipmentChanged
  | SettingChanged
  | SessionStarted
  | SessionEnded
  | SessionAbandoned
  | SetLogged
  | SetCorrected
  | SetUndone
  | RestEnded
  | ExerciseSwapped
  | ExerciseSkipped
  | BlockAdded
  | CautionReported
  | SuggestionShown
  | SuggestionResolved
  | CoachOverride
  | DeloadDecision;

export type HelioEventType = HelioEvent['type'];

export type EventOf<T extends HelioEventType> = Extract<HelioEvent, { type: T }>;

/** Payload-only input for the journal; id, at and v are added on append. */
export type NewEvent<T extends HelioEventType = HelioEventType> = T extends HelioEventType
  ? { type: T; payload: EventOf<T>['payload'] }
  : never;
