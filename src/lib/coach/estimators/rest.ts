import { clamp } from '../util';
import type { Models } from './replay';

export const REST_MIN_S = 30;
export const REST_MAX_S = 240;

/**
 * Useful rest: the shortest rest that keeps the loss per set under 5 %, learned from the intra-session
 * fatigue (ml/MODELE.md 4.4). Until the rest effect is learned beyond its prior, the exercise default stands;
 * afterwards the learned value counts for half.
 */
export function usefulRest(models: Models, exerciseId: string, defaultS: number): number {
	const m = models.byEx.get(exerciseId);
	if (!m || !m.decay.restLearned()) return clamp(defaultS, REST_MIN_S, REST_MAX_S);
	const learned = m.decay.usefulRest();
	return clamp(Math.round((0.5 * learned + 0.5 * defaultS) / 5) * 5, REST_MIN_S, REST_MAX_S);
}
