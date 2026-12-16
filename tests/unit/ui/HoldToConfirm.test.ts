// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHaptics } from '$lib/device/haptics';
import HoldToConfirm from '$lib/ui/HoldToConfirm.svelte';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

const zone = () => screen.getByTestId('hold-zone');

describe('HoldToConfirm', () => {
	it('does not confirm a 200 ms press', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm });
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(200);
		await fireEvent.pointerUp(zone());
		vi.advanceTimersByTime(500);
		expect(onconfirm).not.toHaveBeenCalled();
	});

	it('confirms once at 300 ms and shows the ring while pressing', async () => {
		const onconfirm = vi.fn();
		const haptic = vi.fn();
		render(HoldToConfirm, { onconfirm, haptic });
		await fireEvent.pointerDown(zone());
		expect(screen.getByTestId('hold-ring')).toBeTruthy();
		vi.advanceTimersByTime(299);
		expect(onconfirm).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(onconfirm).toHaveBeenCalledTimes(1);
		expect(haptic).toHaveBeenCalledTimes(1);
		await fireEvent.pointerUp(zone());
		vi.advanceTimersByTime(1000);
		expect(onconfirm).toHaveBeenCalledTimes(1);
		expect(screen.queryByTestId('hold-ring')).toBeNull();
	});

	it('vibrates 20 ms by default through the session haptics', async () => {
		const vibrate = vi.fn();
		Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
		createHaptics({ enabled: true });
		render(HoldToConfirm, {});
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(300);
		expect(vibrate).toHaveBeenCalledWith(20);
	});

	it('stays silent when Vibrations is off or the caller opts out', async () => {
		const vibrate = vi.fn();
		Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
		const h = createHaptics({ enabled: false });
		render(HoldToConfirm, {});
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(300);
		expect(vibrate).not.toHaveBeenCalled();
		cleanup();
		h.enabled = true;
		render(HoldToConfirm, { haptic: false });
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(300);
		expect(vibrate).not.toHaveBeenCalled();
	});

	it('ignores presses while disabledUntil is in the future', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm, disabledUntil: Date.now() + 1500 });
		await fireEvent.pointerDown(zone());
		expect(screen.queryByTestId('hold-ring')).toBeNull();
		vi.advanceTimersByTime(400);
		await fireEvent.pointerUp(zone());
		expect(onconfirm).not.toHaveBeenCalled();
	});

	it('confirms again once the lock has expired', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm, disabledUntil: Date.now() + 1500 });
		vi.advanceTimersByTime(1600);
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(300);
		expect(onconfirm).toHaveBeenCalledTimes(1);
	});

	it('cancels when the pointer leaves or is cancelled', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm });
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(100);
		await fireEvent.pointerLeave(zone());
		vi.advanceTimersByTime(500);
		await fireEvent.pointerDown(zone());
		vi.advanceTimersByTime(100);
		await fireEvent.pointerCancel(zone());
		vi.advanceTimersByTime(500);
		expect(onconfirm).not.toHaveBeenCalled();
	});

	it('Enter and Space confirm immediately', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm });
		await fireEvent.keyDown(zone(), { key: 'Enter' });
		await fireEvent.keyDown(zone(), { key: ' ' });
		expect(onconfirm).toHaveBeenCalledTimes(2);
	});

	it('screen-reader activation (click without pointer) confirms, a real click does not', async () => {
		const onconfirm = vi.fn();
		render(HoldToConfirm, { onconfirm });
		await fireEvent.click(zone(), { detail: 1 });
		expect(onconfirm).not.toHaveBeenCalled();
		await fireEvent.click(zone(), { detail: 0 });
		expect(onconfirm).toHaveBeenCalledTimes(1);
	});

	it('is a focusable, named button', () => {
		render(HoldToConfirm, { label: 'Valider la série' });
		const el = screen.getByRole('button', { name: 'Valider la série' });
		expect(el.getAttribute('tabindex')).toBe('0');
	});
});
