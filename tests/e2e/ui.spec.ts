import { expect, test } from '@playwright/test';

test.describe('/dev/ui', () => {
	test('loads without console errors and shows the three compositions', async ({ page }) => {
		const errors: string[] = [];
		page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
		page.on('pageerror', (e) => errors.push(e.message));

		// The app ships no favicon yet; keep the browser's implicit request from polluting the log.
		await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
		await page.goto('/dev/ui');
		for (const id of ['compo-04', 'compo-05', 'compo-06']) {
			await expect(page.getByTestId(id)).toBeVisible();
		}
		expect(errors).toEqual([]);
	});

	test('has no horizontal overflow at 390 px', async ({ page }) => {
		await page.goto('/dev/ui');
		await expect(page.getByTestId('compo-04')).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});
});
