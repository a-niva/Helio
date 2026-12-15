// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Sheet from '$lib/ui/Sheet.svelte';

afterEach(cleanup);

const children = createRawSnippet(() => ({
	render: () => '<div><button>Un</button><button>Deux</button></div>'
}));

describe('Sheet', () => {
	it('renders a labelled modal dialog when open', () => {
		render(Sheet, { open: true, label: 'Chargement', children });
		const d = screen.getByRole('dialog', { name: 'Chargement' });
		expect(d.getAttribute('aria-modal')).toBe('true');
	});

	it('renders nothing when closed', () => {
		render(Sheet, { open: false, label: 'Chargement', children });
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('closes on Escape', async () => {
		const onclose = vi.fn();
		render(Sheet, { open: true, label: 'Chargement', onclose, children });
		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onclose).toHaveBeenCalledTimes(1);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('closes on scrim click', async () => {
		const onclose = vi.fn();
		render(Sheet, { open: true, label: 'Chargement', onclose, children });
		await fireEvent.click(screen.getByRole('button', { name: 'Fermer', hidden: true }));
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it('traps focus with Tab', async () => {
		render(Sheet, { open: true, label: 'Chargement', children });
		const last = screen.getByRole('button', { name: 'Deux' });
		last.focus();
		await fireEvent.keyDown(window, { key: 'Tab' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Un' }));
	});
});
