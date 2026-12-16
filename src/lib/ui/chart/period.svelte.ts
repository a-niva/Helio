import type { Period } from '$lib/progress/period';

/** Period chosen on Progrès, shared by its cards, its detail views and the exercise sheet. */
export const chartPeriod = $state<{ value: Period }>({ value: '3m' });

/** Exercise shown on the progression curve (null = the most practised). */
export const chartExercise = $state<{ value: string | null }>({ value: null });
