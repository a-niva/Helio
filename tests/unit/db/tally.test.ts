import { describe, expect, it } from 'vitest';
import {
	FREE_SESSION_MIN_SETS,
	countsAsSession,
	isShortSession,
	sessionTallies,
	uncountedSessionIds
} from '$lib/db';
import type { HelioEvent } from '$lib/domain';
import { journal } from '../helpers/journal';

describe('sessionTallies', () => {
	it('counts a planned session from its first set', () => {
		const j = journal().planned('a', 1).end('a');
		const [t] = sessionTallies(j.events);
		expect(t).toMatchObject({ sessionId: 'a', free: false, sets: 1, status: 'ended' });
		expect(countsAsSession(t)).toBe(true);
	});

	it('counts a free session only from FREE_SESSION_MIN_SETS sets', () => {
		const short = journal()
			.free('s', FREE_SESSION_MIN_SETS - 1)
			.end('s');
		const full = journal().free('f', FREE_SESSION_MIN_SETS).end('f');
		expect(countsAsSession(sessionTallies(short.events)[0])).toBe(false);
		expect(isShortSession(sessionTallies(short.events)[0])).toBe(true);
		expect(countsAsSession(sessionTallies(full.events)[0])).toBe(true);
		expect(isShortSession(sessionTallies(full.events)[0])).toBe(false);
	});

	it('never counts a session whose sets were all undone (deleted from the history)', () => {
		const j = journal().planned('a', 3).end('a').undoAll('a');
		const [t] = sessionTallies(j.events);
		expect(t.sets).toBe(0);
		expect(countsAsSession(t)).toBe(false);
		expect(isShortSession(t)).toBe(false);
	});

	it('never counts an abandoned session', () => {
		const j = journal().planned('a', 3).abandon('a');
		expect(countsAsSession(sessionTallies(j.events)[0])).toBe(false);
		expect(uncountedSessionIds(j.events)).toEqual(new Set(['a']));
	});

	it('lists short free sessions as uncounted, not full ones', () => {
		const j = journal().free('s', 2).end('s').planned('p', 1).end('p');
		expect(uncountedSessionIds(j.events as HelioEvent[])).toEqual(new Set(['s']));
	});
});
