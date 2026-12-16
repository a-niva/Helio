// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import GhostDigits, { ghostText } from '$lib/ui/GhostDigits.svelte';
import HoldTimer from '$lib/ui/HoldTimer.svelte';
import RestRing from '$lib/ui/RestRing.svelte';
import VoiceCounter from '$lib/ui/VoiceCounter.svelte';

afterEach(cleanup);

describe('ghostText', () => {
	it('turns every digit into 8 and keeps the other characters', () => {
		expect(ghostText('8')).toBe('8');
		expect(ghostText('1:24')).toBe('8:88');
		expect(ghostText('10:00')).toBe('88:88');
		expect(ghostText('120')).toBe('888');
		expect(ghostText('+0:12')).toBe('+8:88');
	});

	it('pads to the minimum number of cells with unlit 8s', () => {
		expect(ghostText('7', 2)).toBe('88');
		expect(ghostText('12', 2)).toBe('88');
		expect(ghostText('120', 2)).toBe('888');
	});
});

describe('GhostDigits', () => {
	it('carries the ghost in an attribute, never in the text', () => {
		render(GhostDigits, { text: '1:24' });
		const el = screen.getByTestId('ghost-digits');
		expect(el.dataset.ghost).toBe('8:88');
		expect(el.textContent).toBe('1:24');
		expect(el.querySelector('.gd-live')?.textContent).toBe('1:24');
	});

	it('giant counter sits on "88"; the large one has no ghost', async () => {
		const { rerender } = render(VoiceCounter, { value: 8, state: 'counting', size: 'huge' });
		const c = screen.getByTestId('counter');
		expect(c.querySelector<HTMLElement>('[data-ghost]')?.dataset.ghost).toBe('88');
		expect(c.querySelector('.n')?.textContent).toBe('8');
		expect(c.textContent?.trim()).toBe('8');
		await rerender({ value: 8, state: 'counting', size: 'large' });
		expect(c.querySelector('[data-ghost]')).toBeNull();
	});

	it('posed rest timer and hold timer use it', () => {
		render(RestRing, { remaining: 84, total: 120, posed: true });
		expect(
			screen.getByTestId('rest-timer').querySelector<HTMLElement>('.time [data-ghost]')?.dataset
				.ghost
		).toBe('8:88');
		render(HoldTimer, { props: { elapsed: 38, target: 45 } });
		expect(
			screen.getByTestId('hold-timer').querySelector<HTMLElement>('[data-ghost]')?.dataset.ghost
		).toBe('8:88');
	});
});

describe('giant posed rest timer fit', () => {
	const fit = () =>
		screen
			.getByTestId('rest-timer')
			.querySelector<HTMLElement>('.time')!
			.style.getPropertyValue('--fit');

	it('caps the size by the width of its ghost cells', async () => {
		const { rerender } = render(RestRing, { remaining: 84, total: 120, posed: true });
		expect(fit()).toBe('50cqi');
		await rerender({ remaining: 600, total: 600, posed: true });
		expect(fit()).toBe('44cqi');
		await rerender({ remaining: -600, total: 120, posed: true });
		expect(fit()).toBe('35cqi');
	});
});
