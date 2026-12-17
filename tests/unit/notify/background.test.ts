import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	BackgroundNotifier,
	PAUSED_AFTER_MS,
	type BackgroundSnapshot
} from '../../../src/lib/notify/background';

const next = { set: 2, total: 3, exercise: 'Développé couché', value: '16 kg × 10' };

function setup(over: { enabled?: boolean; granted?: boolean } = {}) {
	let hidden = true;
	let snap: BackgroundSnapshot | null = {
		sessionId: 's1',
		sessionName: 'Corps entier A',
		restEndAt: Date.now() + 60_000,
		next
	};
	const display = vi.fn<
		(tag: string, text: { title: string; body: string }, url: string) => Promise<void>
	>(async () => {});
	const dismiss = vi.fn(async () => {});
	const n = new BackgroundNotifier({
		snapshot: () => snap,
		enabled: () => over.enabled ?? true,
		granted: () => over.granted ?? true,
		isHidden: () => hidden,
		display,
		dismiss
	});
	return {
		n,
		display,
		dismiss,
		setHidden: (v: boolean) => (hidden = v),
		setSnap: (s: BackgroundSnapshot | null) => (snap = s)
	};
}

describe('BackgroundNotifier', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('N1: notifies at the end of the rest when hidden', () => {
		const t = setup();
		t.n.sync();
		vi.advanceTimersByTime(59_000);
		expect(t.display).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1_500);
		expect(t.display).toHaveBeenCalledWith(
			'rest',
			{ title: 'Repos terminé', body: 'Série 2 sur 3 · Développé couché · 16 kg × 10' },
			'/seance'
		);
	});
	it('N2: once after 15 minutes hidden, and only once per session', () => {
		const t = setup();
		t.setSnap({ sessionId: 's1', sessionName: 'Corps entier A', restEndAt: null, next: null });
		t.n.sync();
		vi.advanceTimersByTime(PAUSED_AFTER_MS + 1);
		expect(t.display).toHaveBeenCalledTimes(1);
		expect(t.display.mock.calls[0][1].title).toBe('Séance en pause');
		t.n.sync();
		vi.advanceTimersByTime(PAUSED_AFTER_MS * 2);
		expect(t.display).toHaveBeenCalledTimes(1);
	});
	it('coming back before 15 minutes cancels N2 and closes what was shown', () => {
		const t = setup();
		t.n.sync();
		vi.advanceTimersByTime(61_000);
		t.setHidden(false);
		t.n.sync();
		expect(t.dismiss).toHaveBeenCalled();
		vi.advanceTimersByTime(PAUSED_AFTER_MS * 2);
		expect(t.display).toHaveBeenCalledTimes(1);
	});
	it('does nothing when the setting is off, permission missing, page visible or no session', () => {
		for (const t of [setup({ enabled: false }), setup({ granted: false })]) {
			t.n.sync();
			vi.advanceTimersByTime(PAUSED_AFTER_MS * 2);
			expect(t.display).not.toHaveBeenCalled();
		}
		const v = setup();
		v.setHidden(false);
		v.n.sync();
		const none = setup();
		none.setSnap(null);
		none.n.sync();
		vi.advanceTimersByTime(PAUSED_AFTER_MS * 2);
		expect(v.display).not.toHaveBeenCalled();
		expect(none.display).not.toHaveBeenCalled();
	});
	it('does not re-arm N1 when the snapshot is unchanged', () => {
		const t = setup();
		t.n.sync();
		t.n.sync();
		vi.advanceTimersByTime(PAUSED_AFTER_MS);
		expect(t.display.mock.calls.filter((c) => c[0] === 'rest')).toHaveLength(1);
	});
});
