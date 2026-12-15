import { exerciseById } from '$lib/catalog';
import type { EffectiveSet } from '$lib/db';

export interface ExerciseOption {
	id: string;
	name: string;
	sessions: number;
}

/** Exercises with at least one set, the most practised first (default of the progress selector). */
export function exerciseOptions(sets: readonly EffectiveSet[]): ExerciseOption[] {
	const by = new Map<string, Set<string>>();
	for (const s of sets) {
		const set = by.get(s.exerciseId);
		if (set) set.add(s.sessionId);
		else by.set(s.exerciseId, new Set([s.sessionId]));
	}
	return [...by]
		.map(([id, ss]) => ({ id, name: exerciseById(id)?.name ?? id, sessions: ss.size }))
		.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, 'fr'));
}
