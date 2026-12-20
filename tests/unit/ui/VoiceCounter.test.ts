// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import VoiceCounter from '$lib/ui/VoiceCounter.svelte';

afterEach(cleanup);

describe('VoiceCounter', () => {
	it('ghost state shows the planned value without pulse', () => {
		render(VoiceCounter, { value: 12, state: 'ghost', size: 'large' });
		const el = screen.getByRole('status');
		expect(el.dataset.state).toBe('ghost');
		expect(el.querySelector('.n')?.textContent).toBe('12');
		expect(el.querySelector('.vc-planned')?.textContent).toBe('objectif');
		expect(el.querySelector('.pulse')).toBeNull();
	});

	it('counting state pulses', () => {
		render(VoiceCounter, { value: 7, state: 'counting' });
		const el = screen.getByRole('status');
		expect(el.dataset.state).toBe('counting');
		expect(el.querySelector('.pulse')).not.toBeNull();
	});

	it('over state and sizes', () => {
		render(VoiceCounter, { value: 16, state: 'over', size: 'huge' });
		const el = screen.getByRole('status');
		expect(el.classList.contains('over')).toBe(true);
		expect(el.dataset.size).toBe('huge');
	});

	it('defaults to large outside Posture', () => {
		render(VoiceCounter, { value: 1 });
		expect(screen.getByRole('status').dataset.size).toBe('large');
	});

	describe('festive pop and ripple (giant size)', () => {
		const el = () => screen.getByTestId('counter');
		const popped = () =>
			!!el().querySelector('.n.m-count-pop') && !!el().querySelector('.m-ripple');

		it('not on the first paint, then on every counted change', async () => {
			const { rerender } = render(VoiceCounter, { value: 3, state: 'counting', size: 'huge' });
			expect(popped()).toBe(false);
			await rerender({ value: 4, state: 'counting', size: 'huge' });
			expect(popped()).toBe(true);
			const first = el().querySelector('.n');
			await rerender({ value: 5, state: 'over', size: 'huge' });
			expect(popped()).toBe(true);
			// the animated node is a new one, so the CSS animation restarts
			expect(el().querySelector('.n')).not.toBe(first);
		});

		it('never on the planned value; the first counted rep pops', async () => {
			const { rerender } = render(VoiceCounter, { value: 12, state: 'ghost', size: 'huge' });
			await rerender({ value: 10, state: 'ghost', size: 'huge' });
			expect(popped()).toBe(false);
			expect(el().querySelector('.n')?.textContent).toBe('10');
			await rerender({ value: 1, state: 'counting', size: 'huge' });
			expect(popped()).toBe(true);
			await rerender({ value: 12, state: 'ghost', size: 'huge' });
			expect(popped()).toBe(false);
		});
	});
});
