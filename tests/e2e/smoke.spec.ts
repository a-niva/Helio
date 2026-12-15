import { expect, test } from '@playwright/test';

test('home opens the onboarding on a fresh device', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/onboarding$/);
});
