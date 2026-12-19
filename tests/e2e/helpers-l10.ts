import { expect, type Page } from '@playwright/test';
import { laterMic } from './seance-helpers';

/** Onboards at the tap: hypertrophy, intermediate, dumbbells + pull-up bar, default days, 45 min. */
export async function onboard(page: Page) {
	await laterMic(page); // answer the microphone pre-prompt (S24, L9) ahead
	const step = page.getByTestId('step-label');
	await page.goto('/onboarding');
	await expect(step).toContainText('Étape 1 sur 5');
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(step).toContainText('Étape 2 sur 5');
	await page.getByTestId('exp-intermediate').tap();
	await expect(step).toContainText('Étape 3 sur 5');
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await expect(step).toContainText('Étape 4 sur 5');
	await page.getByTestId('continue').tap();
	await expect(step).toContainText('Étape 5 sur 5');
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);
}
