import { expect, type Page } from '@playwright/test';

/** Onboards at the tap: hypertrophy, intermediate, dumbbells + pull-up bar, default days, 45 min. */
export async function onboard(page: Page) {
	const step = page.getByTestId('step-label');
	await page.goto('/onboarding');
	await expect(step).toContainText('Étape 1 sur 4');
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(step).toContainText('Étape 2 sur 4');
	await page.getByTestId('exp-intermediate').tap();
	await expect(step).toContainText('Étape 3 sur 4');
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await expect(step).toContainText('Étape 4 sur 4');
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);
}
