// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Equipment } from '$lib/domain';
import BarLoader from '$lib/loading-bar/BarLoader.svelte';

const equipment: Equipment = {
	items: [
		{
			kind: 'barbell',
			barKg: 20,
			plates: [
				{ kg: 20, count: 2 },
				{ kg: 10, count: 2 }
			]
		}
	]
};

beforeAll(() => {
	Element.prototype.animate ??= () =>
		({ cancel: () => {}, finished: Promise.resolve() }) as unknown as Animation;
});
afterEach(cleanup);

const total = () => screen.getByTestId('loader-total').textContent?.replace(/\s/g, ' ').trim();
const palette = (kg: string) => screen.getByTestId(`palette-${kg}`) as HTMLButtonElement;

describe('BarLoader', () => {
	it('shows the whole bar and adds a plate on both sides', async () => {
		const onchange = vi.fn();
		render(BarLoader, { equipment, mode: 'barbell', totalKg: 60, onchange });
		expect(total()).toBe('60 kg');
		await fireEvent.click(palette('10'));
		expect(onchange).toHaveBeenLastCalledWith(80);
		expect(total()).toBe('80 kg');
	});

	it('greys out exhausted plates and hides the ones not owned', () => {
		render(BarLoader, { equipment, mode: 'barbell', totalKg: 60, onchange: () => {} });
		expect(palette('20').disabled).toBe(true);
		expect(palette('20').textContent).toContain('posé');
		expect(screen.queryByTestId('palette-15')).toBeNull();
		expect(palette('10').disabled).toBe(false);
		expect(palette('10').textContent).toContain('reste 1');
	});

	it('removes a plate when it is touched', async () => {
		const onchange = vi.fn();
		render(BarLoader, { equipment, mode: 'barbell', totalKg: 80, onchange });
		await fireEvent.click(screen.getByRole('button', { name: /Retirer un disque de 20/ }));
		expect(onchange).toHaveBeenLastCalledWith(40);
	});

	it('changes the bare bar by half a kilo or by shortcut', async () => {
		const onchange = vi.fn();
		const onbarchange = vi.fn();
		render(BarLoader, { equipment, mode: 'barbell', totalKg: 60, onchange, onbarchange });
		// the bare bar is set once: folded away until asked for
		expect(screen.queryByRole('button', { name: /Barre plus lourde/ })).toBeNull();
		await fireEvent.click(screen.getByTestId('bar-toggle'));
		await fireEvent.click(screen.getByRole('button', { name: /Barre plus lourde/ }));
		expect(onbarchange).toHaveBeenLastCalledWith(20.5);
		expect(onchange).toHaveBeenLastCalledWith(60.5);
		await fireEvent.click(screen.getByTestId('bar-shortcut-7'));
		expect(onbarchange).toHaveBeenLastCalledWith(7);
		expect(total()).toBe('47 kg');
	});

	it('follows a new total from the parent and says when it cannot be loaded', async () => {
		const { rerender } = render(BarLoader, {
			equipment,
			mode: 'barbell',
			totalKg: 20,
			onchange: () => {}
		});
		await rerender({ totalKg: 65 });
		expect(total()).toBe('60 kg');
		expect(screen.getByText(/pas montable/).textContent).toContain('65');
	});

	it('has no bar setting for dumbbells', () => {
		render(BarLoader, {
			equipment: {
				items: [
					{
						kind: 'dumbbell_adjustable',
						minKg: 2,
						maxKg: 12,
						stepKg: 0,
						count: 2,
						plates: [{ kg: 2.5, count: 4 }]
					}
				]
			},
			mode: 'dumbbell',
			totalKg: 7,
			onchange: () => {}
		});
		expect(total()).toBe('7 kg');
		expect(screen.queryByTestId('bar-setting')).toBeNull();
	});
});
