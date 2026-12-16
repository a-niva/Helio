import {
	chronological,
	createBuilder,
	baseEvents,
	dayOffsets,
	trainingBlock,
	suggestions,
	session,
	startOfDay,
	weekStart,
	DAY,
	HOUR
} from './common.mjs';

/** Veteran: ~100 sessions over ~9 months, a deload accepted for the current week, one swapped exercise. */
export function veteran(now = Date.now()) {
	const b = createBuilder('vet');
	const out = baseEvents(b, now, 285);
	// Previous deload (last cycle), then the current one.
	out.push(
		b.ev('DeloadDecision', now - 70 * DAY, {
			weekStart: weekStart(now - 70 * DAY),
			decision: 'accepted'
		})
	);
	out.push(...trainingBlock(b, now, dayOffsets(100, 3, 4).slice(0, 100), { weeks: 39 }));
	// One swapped exercise: yesterday-ish, push-ups replaced by incline push-ups.
	out.push(
		...session(b, `${b.nextId()}-swap`, startOfDay(now) - 3 * DAY + 18 * HOUR, 'Full body A', [
			{
				exerciseId: 'goblet-squat',
				sets: [
					{ kg: 22, reps: 10 },
					{ kg: 22, reps: 10 },
					{ kg: 22, reps: 9 }
				]
			},
			{
				exerciseId: 'incline-push-up',
				swappedFrom: 'push-up',
				sets: [{ reps: 14 }, { reps: 13 }, { reps: 12 }]
			}
		])
	);
	out.push(
		...suggestions(b, now, [
			{
				exerciseId: 'goblet-squat',
				value: 24,
				previous: 22,
				outcome: 'accepted',
				reason: 'Trois séries à 22 kg, on passe à 24 kg.'
			},
			{
				exerciseId: 'dumbbell-bench-press',
				value: 24,
				previous: 22,
				outcome: 'accepted',
				reason: 'Charge maximale de tes haltères atteinte.'
			},
			{
				exerciseId: 'plank',
				field: 'hold',
				value: 70,
				previous: 65,
				outcome: 'modified',
				reason: 'Tu as tenu 65 s.'
			}
		])
	);
	// Deload accepted for the current week (derivable: DeloadDecision accepted, weekStart this Monday).
	out.push(
		b.ev('DeloadDecision', now - 2 * HOUR, { weekStart: weekStart(now), decision: 'accepted' })
	);
	return chronological(out);
}
