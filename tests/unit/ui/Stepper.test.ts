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
		// A coach value turns into a user value once the user steps (DS-07e)
		expect(document.querySelector('[data-source="user"]')).not.toBeNull();
	});

	it('marks a coach value until the user changes it', async () => {
		render(Stepper, { label: 'Reps', value: 12, source: 'coach' });
		expect(document.querySelector('[data-source="coach"]')).not.toBeNull();
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Plus/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Plus/ }));
		expect(document.querySelector('[data-source="coach"]')).toBeNull();
	});

	it('shows the why glyph on a coach value and reports taps', async () => {
		const onwhy = vi.fn();
		render(Stepper, { label: 'Reps', value: 12, source: 'coach', onwhy });
		await fireEvent.click(screen.getByTestId('coach-why'));
		expect(onwhy).toHaveBeenCalledTimes(1);
	});

	it('pulses a haptic on every step', async () => {
		const haptic = vi.fn();
		render(Stepper, { label: 'Reps', value: 5, haptic });
		await fireEvent.pointerDown(screen.getByRole('button', { name: /Plus/ }));
		await fireEvent.pointerUp(screen.getByRole('button', { name: /Plus/ }));
		expect(haptic).toHaveBeenCalledTimes(1);
	});

	it('explains a disabled + for 2 s instead of staying silent', async () => {
		vi.useFakeTimers();
		render(Stepper, { label: 'Charge', value: 24, max: 24, maxHint: '24 kg, c’est ton max.' });
		const plus = screen.getByRole('button', { name: /Plus/ });
		expect(plus.getAttribute('aria-disabled')).toBe('true');
		expect((plus as HTMLButtonElement).disabled).toBe(false);
		await fireEvent.pointerDown(plus);
		await fireEvent.pointerUp(plus);
		expect(screen.getByTestId('stepper-hint').textContent).toContain('ton max');
		vi.advanceTimersByTime(2001);
		await Promise.resolve();
		expect(screen.queryByTestId('stepper-hint')).toBeNull();
	});
});

describe('Stepper fluid', () => {
	it('is opt-in: the fluid class only appears with the prop', () => {
		const { container } = render(Stepper, { label: 'Charge', value: 20 });
		expect(container.querySelector('.stepper')!.classList.contains('fluid')).toBe(false);
		cleanup();
		const r = render(Stepper, { label: 'Charge', value: 20, fluid: true });
		expect(r.container.querySelector('.stepper')!.classList.contains('fluid')).toBe(true);
	});
});
