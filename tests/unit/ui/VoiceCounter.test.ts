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
		expect(el.querySelector('.vc-planned')?.textContent).toBe('prévu');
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
});
