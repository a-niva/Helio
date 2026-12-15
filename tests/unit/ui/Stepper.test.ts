// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Stepper from '$lib/ui/Stepper.svelte';

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe('Stepper', () => {
	it('steps up and down within bounds', async () => {
		const onchange = vi.fn();
		render(Stepper, { label: 'Reps', value: 5, min: 4, max: 6, onchange });
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Plus/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Plus/ }));
		expect(onchange).toHaveBeenLastCalledWith(6);
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Moins/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Moins/ }));
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Moins/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Moins/ }));
		expect(onchange).toHaveBeenLastCalledWith(4);
	});

	it('disables + at max and - at min', () => {
		render(Stepper, { label: 'Charge', value: 10, min: 10, max: 10 });
		expect((screen.getByRole('button', { name: /Plus/ }) as HTMLButtonElement).disabled).toBe(true);
		expect((screen.getByRole('button', { name: /Moins/ }) as HTMLButtonElement).disabled).toBe(
			true
		);
	});

	it('repeats on long press, accelerating, and stops at max', async () => {
		vi.useFakeTimers();
		const onchange = vi.fn();
		render(Stepper, { label: 'Reps', value: 0, max: 5, onchange });
		const plus = screen.getByRole('button', { name: /Plus/ });
		await fireEvent.pointerDown(plus);
		expect(onchange).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(299);
		expect(onchange).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(1 + 80 * 10);
		expect(onchange).toHaveBeenLastCalledWith(5);
		expect(onchange).toHaveBeenCalledTimes(5);
		await fireEvent.pointerUp(plus);
	});

	it('avoids float drift with decimal steps and marks coach source', async () => {
		const onchange = vi.fn();
		render(Stepper, { label: 'Charge', value: 22.5, step: 0.1, source: 'coach', onchange });
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Plus/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Plus/ }));
		expect(onchange).toHaveBeenCalledWith(22.6);
		expect(document.querySelector('[data-source="coach"]')).not.toBeNull();
	});
});
