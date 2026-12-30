import type { EquipmentItem } from './catalog';

/**
 * A second bar for arm work. Optional on a stored `barbell` item: one without `role` is the
 * straight bar, as in every journal written before.
 */
export type BarRole = 'curl';
export type BarbellItem = Extract<EquipmentItem, { kind: 'barbell' }> & { role?: BarRole };
