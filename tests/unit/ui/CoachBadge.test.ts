// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CoachBadge from '$lib/ui/CoachBadge.svelte';

afterEach(cleanup);

describe('CoachBadge', () => {
	it('is a button whose accessible name keeps the visible text', async () => {
		const onclick = vi.fn();
		render(CoachBadge, { text: '↑2 kg', onclick });
		const b = screen.getByRole('button', { name: '↑2 kg, Pourquoi ce changement ?' });
		expect(b.textContent?.trim()).toBe('↑2 kg');
		expect(b.classList.contains('cbadge-hit')).toBe(true);
		await fireEvent.click(b);
		expect(onclick).toHaveBeenCalledTimes(1);
	});

	it('takes a custom label and test id', () => {
		render(CoachBadge, { text: '+1 rep', onclick: () => {}, label: 'Pourquoi ?', testid: 'b' });
		expect(screen.getByTestId('b').getAttribute('aria-label')).toBe('+1 rep, Pourquoi ?');
	});

	it('without onclick it is a plain pill, no target', () => {
		render(CoachBadge, { text: '↓' });
		expect(screen.queryByRole('button')).toBeNull();
		const pill = screen.getByTestId('coach-badge');
		expect(pill.tagName).toBe('SPAN');
		expect(pill.classList.contains('cbadge-hit')).toBe(false);
	});
});
