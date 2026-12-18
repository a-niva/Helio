// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TextAction from '$lib/ui/TextAction.svelte';

afterEach(cleanup);

describe('TextAction', () => {
	it('is a button that calls onclick', async () => {
		const onclick = vi.fn();
		render(TextAction, { label: 'Passer', onclick, testid: 'ta' });
		const el = screen.getByRole('button', { name: 'Passer' });
		expect(el.tagName).toBe('BUTTON');
		await fireEvent.click(el);
		expect(onclick).toHaveBeenCalledTimes(1);
	});
	it('is a link when href is given, with tone and alignment classes', () => {
		render(TextAction, { label: 'Voir', href: '/x', tone: 'danger', align: 'end' });
		const el = screen.getByRole('link', { name: 'Voir' });
		expect(el.getAttribute('href')).toBe('/x');
		expect(el.className).toContain('ta-danger');
		expect(el.className).toContain('ta-end');
	});
});
