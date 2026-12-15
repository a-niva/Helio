// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import UndoToast from '$lib/ui/UndoToast.svelte';

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe('UndoToast', () => {
	it('expires after 5 s', () => {
		vi.useFakeTimers();
		const onexpire = vi.fn();
		render(UndoToast, { message: 'Série 3 enregistrée', onexpire });
		vi.advanceTimersByTime(4999);
		expect(onexpire).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(onexpire).toHaveBeenCalledTimes(1);
	});

	it('calls onundo and does not expire once unmounted', async () => {
		vi.useFakeTimers();
		const onexpire = vi.fn();
		const onundo = vi.fn();
		const { unmount } = render(UndoToast, { message: 'ok', onexpire, onundo });
		await fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
		expect(onundo).toHaveBeenCalledTimes(1);
		unmount();
		vi.advanceTimersByTime(6000);
		expect(onexpire).not.toHaveBeenCalled();
	});
});
