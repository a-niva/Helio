import { expect, test } from '@playwright/test';
import { onboard } from './helpers-l10';
import { watch } from './helpers-l11';

test.use({ hasTouch: true });

test('10-4 Plan : cycle, semaine type, objectif, Bibliothèque', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await page.goto('/plan');

	await expect(page.getByTestId('cycle-title')).toHaveText(/Semaine 1 sur \d, puis allègement/);
	await expect(page.getByTestId('plan-day')).toHaveCount(3);
	await expect(page.getByTestId('plan-day').first()).toContainText('~');
	await expect(page.getByTestId('weekly-goal')).toHaveText('3');
	await expect(page.getByTestId('frequency-proposal')).toHaveCount(0);
	await expect(page.getByTestId('to-library')).toHaveAttribute('href', /\/bibliotheque$/);
	expect(errors).toEqual([]);
});
