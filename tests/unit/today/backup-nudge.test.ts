import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { backupNudgeDue } from '$lib/today/backup-nudge';
import { DAY, MONDAY, journal } from '../helpers/journal';

const sessions = (n: number) => {
	const j = journal(MONDAY - 40 * DAY);
	for (let i = 0; i < n; i++) j.planned(`s${i}`, 1).end(`s${i}`);
	return j.events;
};

describe('backup line on Aujourd’hui', () => {
	it('waits for three sessions', () => {
		expect(backupNudgeDue(DEFAULT_SETTINGS, MONDAY, sessions(2), null)).toBe(false);
		expect(backupNudgeDue(DEFAULT_SETTINGS, MONDAY, sessions(3), null)).toBe(true);
	});

	it('stays quiet for 30 days once postponed', () => {
		expect(backupNudgeDue(DEFAULT_SETTINGS, MONDAY, sessions(3), MONDAY - 29 * DAY)).toBe(false);
		expect(backupNudgeDue(DEFAULT_SETTINGS, MONDAY, sessions(3), MONDAY - 31 * DAY)).toBe(true);
	});

	it('stays quiet after a recent export', () => {
		const settings = { ...DEFAULT_SETTINGS, data: { lastExportAt: MONDAY - DAY } };
		expect(backupNudgeDue(settings, MONDAY, sessions(3), null)).toBe(false);
	});
});
