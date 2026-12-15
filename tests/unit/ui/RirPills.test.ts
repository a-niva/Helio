// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RirPills from '$lib/ui/RirPills.svelte';

afterEach(cleanup);

describe('RirPills', () => {
	it('selects then deselects on second tap', async () => {
		const onchange = vi.fn();
		render(RirPills, { onchange });
		const two = screen.getByRole('radio', { name: 'Réserve 2' });
		await fireEvent.click(two);
		expect(onchange).toHaveBeenLastCalledWith(2);
		expect(two.getAttribute('aria-checked')).toBe('true');
		await fireEvent.click(two);
		expect(onchange).toHaveBeenLastCalledWith(null);
		expect(two.getAttribute('aria-checked')).toBe('false');
	});

	it('switches selection and exposes 4+', async () => {
		const onchange = vi.fn();
		render(RirPills, { value: 1, onchange });
		await fireEvent.click(screen.getByRole('radio', { name: 'Réserve 4+' }));
		expect(onchange).toHaveBeenLastCalledWith(4);
	});
});
