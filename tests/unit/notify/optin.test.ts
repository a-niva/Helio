import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import {
	dismissOptIn,
	enableNotifications,
	optInDue,
	readOptInDismissed
} from '../../../src/lib/notify/optin';
import { DEFAULT_SETTINGS } from '../../../src/lib/domain';
import type { HelioEvent } from '../../../src/lib/domain/events';

let n = 0;
const ev = (type: string, payload: unknown): HelioEvent =>
	({ id: `e${n++}`, at: n, type, payload }) as unknown as HelioEvent;
const logged = (id: string) =>
	ev('SetLogged', { sessionId: id, blockId: 'b1', exerciseId: 'push-up', result: {} });
const done = [
	ev('SessionStarted', { sessionId: 's' }),
	logged('s'),
	ev('SessionEnded', { sessionId: 's' })
];
const base = {
	events: done,
	settings: DEFAULT_SETTINGS,
	dismissed: false,
	permission: 'default' as const,
	supported: true
};

describe('optInDue', () => {
	it('is due after a finished session with a logged set', () => {
		expect(optInDue(base)).toBe(true);
		expect(optInDue({ ...base, permission: 'granted' })).toBe(true);
	});
	it('waits for that session (never during onboarding)', () => {
		expect(optInDue({ ...base, events: [] })).toBe(false);
		expect(optInDue({ ...base, events: done.slice(0, 2) })).toBe(false);
		expect(optInDue({ ...base, events: [done[0], done[2]] })).toBe(false);
		const undone = ev('SetUndone', { setEventId: done[1].id });
		expect(optInDue({ ...base, events: [...done, undone] })).toBe(false);
	});
	it('stays away once a setting is on, dismissed, denied or unsupported', () => {
		const on = {
			...DEFAULT_SETTINGS,
			engagement: { ...DEFAULT_SETTINGS.engagement, reminders: true }
		};
		expect(optInDue({ ...base, settings: on })).toBe(false);
		const notify = ev('SettingChanged', { key: 'session.notify', value: true });
		expect(optInDue({ ...base, events: [...done, notify] })).toBe(false);
		expect(optInDue({ ...base, dismissed: true })).toBe(false);
		expect(optInDue({ ...base, permission: 'denied' })).toBe(false);
		expect(optInDue({ ...base, permission: 'unsupported' })).toBe(false);
		expect(optInDue({ ...base, supported: false })).toBe(false);
	});
});

describe('enableNotifications', () => {
	const run = async (answer: NotificationPermission, periodic: boolean) => {
		const append = vi.fn(async () => ({}) as HelioEvent);
		const result = await enableNotifications({
			request: async () => answer,
			journal: { append },
			periodicSupported: () => periodic
		});
		return { result, written: (append.mock.calls as unknown[][]).map((c) => c[0]) };
	};
	const setting = (key: string) => ({ type: 'SettingChanged', payload: { key, value: true } });

	it('turns both settings on when allowed', async () => {
		expect(await run('granted', true)).toEqual({
			result: 'enabled',
			written: [setting('session.notify'), setting('engagement.reminders')]
		});
	});
	it('leaves reminders off without periodic sync', async () => {
		expect((await run('granted', false)).written).toEqual([setting('session.notify')]);
	});
	it('writes nothing when refused or closed', async () => {
		for (const answer of ['denied', 'default'] as const)
			expect(await run(answer, true)).toEqual({ result: 'denied', written: [] });
	});
});

describe('dismissal', () => {
	it('is remembered', () => {
		const map = new Map<string, string>();
		const storage = () => ({
			getItem: (k: string) => map.get(k) ?? null,
			setItem: (k: string, v: string) => void map.set(k, v)
		});
		expect(readOptInDismissed(storage)).toBe(false);
		dismissOptIn(storage);
		expect(readOptInDismissed(storage)).toBe(true);
	});
	it('survives an unavailable storage', () => {
		const broken = () => {
			throw new Error('denied');
		};
		expect(readOptInDismissed(broken)).toBe(false);
		expect(() => dismissOptIn(broken)).not.toThrow();
	});
});
