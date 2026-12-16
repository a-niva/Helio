// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Sheet from '$lib/ui/Sheet.svelte';

// jsdom has no Web Animations: the exit transition finishes at once.
beforeEach(() => {
	Element.prototype.animate = function () {
		const a = {
			currentTime: 0,
			cancel() {},
			finish() {},
			pause() {},
			play() {},
			set onfinish(fn: (() => void) | null) {
				if (fn) queueMicrotask(fn);
			}
		};
		return a as unknown as Animation;
	};
});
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
		await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
	});

	it('closes on scrim click', async () => {
		const onclose = vi.fn();
		render(Sheet, { open: true, label: 'Chargement', onclose, children });
		await fireEvent.click(document.querySelector('.scrim') as HTMLElement);
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it('traps focus with Tab', async () => {
		render(Sheet, { open: true, label: 'Chargement', children });
		const last = screen.getByRole('button', { name: 'Deux' });
		last.focus();
		await fireEvent.keyDown(window, { key: 'Tab' });
		// The close button (44 px) is the first focusable element of the sheet
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fermer' }));
	});

	it('shows an optional title and a 44 px close button that closes', async () => {
		const onclose = vi.fn();
		render(Sheet, { open: true, label: 'Pause', title: 'En pause', onclose, children });
		expect(screen.getByRole('heading', { name: 'En pause' })).toBeTruthy();
		await fireEvent.click(screen.getByTestId('sheet-close'));
		expect(onclose).toHaveBeenCalledTimes(1);
	});

	it('applies the requested detent', () => {
		render(Sheet, { open: true, label: 'Pause', detent: 'half', children });
		expect(screen.getByRole('dialog').classList.contains('half')).toBe(true);
	});
});
