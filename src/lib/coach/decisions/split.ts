/*
 * Week template (split). Evidence: training a muscle ≥ 2×/week beats 1×/week for hypertrophy
 * (Schoenfeld, Ogborn & Krieger 2016); with weekly volume equated, full-body and split routines
 * give similar strength and size (e.g. Ramos-Campo et al. 2024). So the split follows the number of
 * days: 1–3 days → two different full-body sessions (A: squat + horizontal push/pull, B: hinge +
 * vertical push/pull); 4+ days → upper / lower, each muscle still hit twice a week. Never a
 * « one muscle per day » split.
 */
import type { Exercise, Muscle, MovementPattern } from '../../domain';
import { MUSCLES } from '../../domain';
import { sessionTallies } from '../../db/views/tally';
import type { Env } from '../env';

export type SlotId = 'full-a' | 'full-b' | 'upper' | 'lower';

export const SLOT_NAME: Record<SlotId, string> = {
	'full-a': 'Corps entier A',
	'full-b': 'Corps entier B',
	upper: 'Haut du corps',
	lower: 'Bas du corps'
};

const UPPER: readonly Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'core'];
const LOWER: readonly Muscle[] = ['quads', 'glutes_hams', 'core'];

/** Muscles a slot trains. */
export const SLOT_MUSCLES: Record<SlotId, readonly Muscle[]> = {
	'full-a': MUSCLES,
	'full-b': MUSCLES,
	upper: UPPER,
	lower: LOWER
};

/** Patterns a slot leans on, so that A and B really differ. */
const SLOT_FAVOURS: Record<SlotId, readonly MovementPattern[]> = {
	'full-a': ['squat', 'push_horizontal', 'pull_horizontal'],
	'full-b': ['hinge', 'lunge', 'push_vertical', 'pull_vertical'],
	upper: [],
	lower: []
};

export const SLOT_FAVOUR_BONUS = 1.5;

export function templateFor(sessionsPerWeek: number): readonly SlotId[] {
	return sessionsPerWeek >= 4 ? ['upper', 'lower'] : ['full-a', 'full-b'];
}

export function favours(slot: SlotId, ex: Exercise): boolean {
	return SLOT_FAVOURS[slot].includes(ex.pattern);
}

/** Share of the week's sessions that train `m` (1 for full body, 1/2 for upper / lower). */
export function shareOf(template: readonly SlotId[], m: Muscle): number {
	return template.filter((s) => SLOT_MUSCLES[s].includes(m)).length / template.length;
}

/** The next slots of the week: after the last planned session done (by its name), in order. */
export function nextSlots(env: Env, count: number): SlotId[] {
	const template = templateFor(env.profile.sessionsPerWeek);
	// Abandoned sessions and sessions emptied from the history never happened for the rotation.
	const voided = new Set(
		sessionTallies(env.ctx.events)
			.filter((t) => t.status === 'abandoned' || (t.status === 'ended' && t.sets === 0))
			.map((t) => t.sessionId)
	);
	let start = (env.j.sessionIds.length - voided.size) % template.length;
	for (let i = env.ctx.events.length - 1; i >= 0; i--) {
		const e = env.ctx.events[i];
		if (e.type !== 'SessionStarted' || e.at > env.now || voided.has(e.payload.sessionId)) continue;
		const at = template.findIndex((s) => SLOT_NAME[s] === e.payload.plan.name);
		if (at < 0) continue; // a free session or an older name: look further back
		start = (at + 1) % template.length;
		break;
	}
	return Array.from({ length: count }, (_, i) => template[(start + i) % template.length]);
}
