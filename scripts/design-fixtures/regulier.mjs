import {
	chronological,
	createBuilder,
	baseEvents,
	dayOffsets,
	trainingBlock,
	suggestions
} from './common.mjs';

/** Regular: 6 weeks x 3 sessions, last one yesterday, recent record, a few suggestions. */
export function regulier(now = Date.now(), { lastOffset = 2, prefix = 'reg' } = {}) {
	const b = createBuilder(prefix);
	const out = baseEvents(b, now, 6 * 7 + lastOffset + 2);
	out.push(...trainingBlock(b, now, dayOffsets(18, 3, lastOffset), { weeks: 6 }));
	out.push(
		...suggestions(b, now - (lastOffset - 1) * 86_400_000, [
			{
				exerciseId: 'goblet-squat',
				value: 20,
				previous: 18,
				outcome: 'accepted',
				reason: 'Tu as tenu 12 reps aux trois séries : on monte de 2 kg.'
			},
			{
				exerciseId: 'dumbbell-bench-press',
				value: 16,
				previous: 14,
				outcome: 'accepted',
				reason: 'Trois séries propres à 14 kg, on passe à 16 kg.'
			},
			{
				exerciseId: 'push-up',
				field: 'reps',
				value: 14,
				previous: 13,
				outcome: 'modified',
				reason: 'Une répétition de plus que la dernière fois.'
			},
			{
				exerciseId: 'plank',
				field: 'hold',
				value: 55,
				previous: 50,
				outcome: 'accepted',
				reason: 'Tu as tenu 50 s sans trembler.'
			},
			{
				exerciseId: 'dumbbell-curl',
				value: 12,
				previous: 10,
				outcome: 'refused',
				reason: 'Les 10 kg passent bien, essaie 12 kg.'
			}
		])
	);
	return chronological(out);
}
