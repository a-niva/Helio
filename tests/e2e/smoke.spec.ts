import { expect, test } from '@playwright/test';

test('home shows HELIO', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'HELIO' })).toBeVisible();
});
