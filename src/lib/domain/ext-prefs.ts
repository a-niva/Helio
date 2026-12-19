/** Preference extensions: types the frozen domain does not carry. */

/** Movement families probed at onboarding instead of every exercise. */
export type FamilyId =
	'push' | 'press' | 'row' | 'pullup' | 'squat' | 'hinge' | 'lunge' | 'core' | 'arms' | 'carry';

/** 1 = likes, -1 = avoids; absent = neutral. */
export type FamilyPrefs = Partial<Record<FamilyId, 1 | -1>>;

/**
 * Stored as `SettingChanged { key, value: FamilyPrefs }`; the last one wins.
 * `currentSettings` ignores unknown keys; read it with `familyPrefs` from `$lib/catalog`.
 */
export const FAMILY_PREFS_KEY = 'preferences.families';
