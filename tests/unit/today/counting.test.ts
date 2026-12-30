import { describe, expect, it } from 'vitest';
import { effectiveSets } from '$lib/db';
import { rhythm } from '$lib/engagement/rhythm';
import { templateFor, SLOT_NAME, nextSlots } from '$lib/coach/decisions/split';
import { createEnv } from '$lib/coach';
import { coachContext, frequencyProposal, weekCells } from '$lib/today';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { DAY, MONDAY, journal } from '../helpers/journal';

const NOW = MONDAY + 4 * DAY;

describe('what counts as a session of the week', () => {
	it('week strip: a deleted session is not done any more', () => {
		const j = journal().planned('a', 3).end('a').undoAll('a');
		expect(weekCells(j.events, NOW, [0, 2, 4])[0]).toMatchObject({ done: false, short: false });
	});

	it('week strip: a short free session is marked as such, not done', () => {
		const j = journal().free('s', 3).end('s');
		expect(weekCells(j.events, NOW, [0, 2, 4])[0]).toMatchObject({ done: false, short: true });
	});

	it('week strip: a full session on the same day wins over a short one', () => {
		const j = journal().free('s', 3).end('s').planned('a', 3).end('a');
		expect(weekCells(j.events, NOW, [0, 2, 4])[0]).toMatchObject({ done: true, short: false });
	});

	it('rhythm ignores short free sessions', () => {
		const j = journal().free('s', 3).end('s');
		expect(rhythm(effectiveSets(j.events), j.events, NOW, 1).cells.at(-1)?.sessions ?? 0).toBe(0);
	});

	it('frequency proposal ignores deleted and short sessions', () => {
		const j = journal(MONDAY - 14 * DAY);
		for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) j.free(id, 2).end(id);
		expect(frequencyProposal(j.events, NOW, 3)).toBeNull();
	});

	it('a deleted or abandoned planned session does not move the A/B rotation', () => {
		const first = SLOT_NAME[templateFor(3)[0]];
		for (const j of [
			journal().planned('a', 3, first).end('a').undoAll('a'),
			journal().planned('a', 3, first).abandon('a')
		]) {
			const env = createEnv(
				coachContext({
					now: NOW,
					events: j.events,
					equipment: { items: [] },
					settings: DEFAULT_SETTINGS
				})
			);
			expect(nextSlots(env, 1)[0]).toBe(templateFor(3)[0]);
		}
	});
});
