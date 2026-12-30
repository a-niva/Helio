import { expect, test } from '@playwright/test';
import { watch } from './seance-helpers';

declare global {
	interface Window {
		__HELIO_E2E__?: boolean;
	}
}

test('phone lying still on a picked exercise keeps the load screen until a rep is counted', async ({
	page
}) => {
	const { errors } = watch(page);
	await page.addInitScript(() => {
		window.__HELIO_E2E__ = true;
		localStorage.setItem('helio.mic', 'granted');
	});
	await page.goto('/seance?libre=push-up');
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture && !!window.__helioFakeVoice);

	await page.evaluate(() => window.__helioFakePosture!.set('posed'));
	await page.waitForTimeout(600);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(page.getByTestId('set-posed')).toHaveCount(0);

	await page.evaluate(() => window.__helioFakeVoice!.emit('un'));
	await expect(page.getByTestId('set-posed')).toBeVisible();
	expect(errors).toEqual([]);
});
