/** L11 extensions: types the frozen domain does not carry. */

/** Day of the week, 0 = Monday … 6 = Sunday. */
export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Training days chosen at onboarding, stored as `SettingChanged { key, value: WeekDay[] }`.
 * `currentSettings` ignores unknown keys; read it with `preferredDays` from `$lib/settings`.
 */
export const PREFERRED_DAYS_KEY = 'engagement.days';
