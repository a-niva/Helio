import { expect, test } from '@playwright/test';
import { onboard } from './helpers-l10';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

test('10-3 Préparer : 30 min, retirer puis remettre, démarrer', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await page.goto('/preparer');

	await page.getByTestId('min-30').tap();
	await expect(page.getByTestId('min-30')).toHaveAttribute('aria-checked', 'true');
	const est = await page.getByTestId('estimated').textContent();
	const min = Number(/~\s*(\d+)/.exec(est ?? '')?.[1]);
	expect(min).toBeGreaterThanOrEqual(27);
	expect(min).toBeLessThanOrEqual(33);

	const items = page.getByTestId('prep-item');
	const n = await items.count();
	expect(n).toBeGreaterThan(1);
	const first = await items.first().getByTestId('exercise-row').textContent();
	await items.first().getByTestId('remove').tap();
	await expect(page.getByTestId('removed-note')).toContainText('Retiré pour tenir en 30');
	await expect(page.getByTestId('restore')).toBeVisible();
	await page.getByTestId('restore').tap();
	await expect(page.getByTestId('removed-note')).toHaveCount(0);
	await expect(items.first().getByTestId('exercise-row')).toHaveText(first ?? '');

	await items.nth(1).getByTestId('up').tap();
	await expect(items.nth(0).getByTestId('exercise-row')).not.toHaveText(first ?? '');

	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();
	expect((await readEvents(page)).some((e) => e.type === 'SessionStarted')).toBe(true);
	expect(errors).toEqual([]);
});

test('R2-10 Préparer : commandes impossibles masquées, plus de « Séance libre »', async ({
	page
}) => {
	await onboard(page);
	await page.goto('/preparer');
	const items = page.getByTestId('prep-item');
	await expect(items.first()).toBeVisible();
	await expect(items.first().getByTestId('up')).toBeHidden();
	await expect(items.first().getByTestId('down')).toBeVisible();
	await expect(items.last().getByTestId('down')).toBeHidden();
	await expect(page.getByTestId('free-session')).toHaveCount(0);
	await expect(page.getByText('bientôt')).toHaveCount(0);
});
