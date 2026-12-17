import { expect, test, type Page } from '@playwright/test';
import { expectTargets, expectTextSizes, seed, seedEvents, watch } from './helpers-l12';

test.use({ hasTouch: true });

async function openSquatCurve(page: Page) {
	await seed(page, seedEvents(), '/progres/detail?q=progression');
	await page.getByTestId('period-all').tap();
	await page.getByTestId('pill-goblet-squat').tap();
	await expect(page.getByTestId('q-progress-answer')).toContainText('Squat gobelet');
	return page.getByTestId('progress-chart-plot');
}

test('ChartPro : glisser sur la courbe montre la bulle (valeur, date, séries), dans les bords', async ({
	page
}) => {
	const errors = watch(page);
	const plot = await openSquatCurve(page);
	const box = (await plot.boundingBox())!;
	const tip = page.getByTestId('progress-chart-tip');
	await expect(tip).toHaveCount(0);

	// press near the left edge, then drag to the right edge: the cursor follows, snapped to points
	await page.mouse.move(box.x + 4, box.y + box.height / 2);
	await page.mouse.down();
	await expect(tip).toBeVisible();
	const first = await tip.textContent();
	await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
	await expect(tip).not.toHaveText(first!);
	await page.mouse.up();
	await expect(tip).toContainText('kg');
	await expect(tip).toContainText('×');
	await expect(tip).toContainText('en réserve');
	await expect(page.getByTestId('chart-active')).toHaveCount(1);
	await expect(page.getByTestId('progress-chart-live')).toContainText('kg');

	// the tooltip stays inside the chart and does not cover the scrubbed point
	const t = (await tip.boundingBox())!;
	expect(t.x).toBeGreaterThanOrEqual(box.x - 0.5);
	expect(t.x + t.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
	const dot = (await page.getByTestId('chart-active').boundingBox())!;
	const cx = dot.x + dot.width / 2;
	const cy = dot.y + dot.height / 2;
	expect(cx > t.x && cx < t.x + t.width && cy > t.y && cy < t.y + t.height).toBe(false);

	// vertical scrolling stays with the page
	expect(await plot.evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y');
	expect(errors).toEqual([]);
});

test('ChartPro : clavier (flèches, Début, Fin, Échap, Entrée vers la séance)', async ({ page }) => {
	const plot = await openSquatCurve(page);
	const live = page.getByTestId('progress-chart-live');
	await plot.focus();
	await page.keyboard.press('End');
	const last = await live.textContent();
	expect(last).toContain('kg');
	await expect(plot).toHaveAttribute('aria-valuenow', '8');
	await page.keyboard.press('ArrowLeft');
	await expect(plot).toHaveAttribute('aria-valuenow', '7');
	await expect(live).not.toHaveText(last!);
	await page.keyboard.press('Home');
	await expect(plot).toHaveAttribute('aria-valuenow', '1');
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('progress-chart-tip')).toHaveCount(0);
	await page.keyboard.press('End');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/historique\?s=sq7$/);
	await expect(page.getByTestId('day-detail')).toContainText('Squat gobelet');
});

test('ChartPro : un tap sur le point choisi ouvre la séance', async ({ page }) => {
	const plot = await openSquatCurve(page);
	const box = (await plot.boundingBox())!;
	await plot.tap({ position: { x: 4, y: box.height / 2 } });
	await expect(page.getByTestId('progress-chart-tip')).toBeVisible();
	await plot.tap({ position: { x: 4, y: box.height / 2 } });
	await expect(page).toHaveURL(/\/historique\?s=sq0$/);
	await expect(page.getByTestId('session-detail')).toBeVisible();
});

test('Puces de période : appliquées à toutes les cartes et à la vue détaillée', async ({
	page
}) => {
	await seed(page, seedEvents());
	const answer = page.getByTestId('q-progress-answer');
	await page.getByTestId('period-all').tap();
	await expect(page.getByTestId('period-all')).toHaveAttribute('aria-checked', 'true');
	const all = await answer.textContent();
	await page.getByTestId('period-4w').tap();
	await expect(page.getByTestId('period-4w')).toHaveAttribute('aria-checked', 'true');
	await expect(answer).not.toHaveText(all!);
	const regular4 = await page.getByTestId('q-regular-figure').textContent();
	// the regularity card always shows the last 8 weeks, whatever the period
	expect(regular4).toMatch(/^\d+\/[78]\s/);

	await page.getByTestId('q-progress').tap();
	await expect(page.getByTestId('period-4w')).toHaveAttribute('aria-checked', 'true');
	const few = await page.getByTestId('period-session').count();
	expect(few).toBeLessThan(8);
	await page.getByTestId('period-all').tap();
	await expect(page.getByTestId('period-session')).toHaveCount(8);
	await expectTargets(page);
	await expectTextSizes(page);
});

test('Historique : calendrier, tap sur un jour, mois par flèches et balayage', async ({ page }) => {
	const errors = watch(page);
	await seed(page, seedEvents(), '/historique');
	const title = page.getByTestId('cal-title');
	await expect(page.getByTestId('cal-next')).toBeDisabled();
	await expect(page.getByTestId('month-summary')).toContainText('au rythme');

	const done = page.locator('[data-testid="cal-day"][data-state="done"]').first();
	await expect(done).toHaveAttribute('aria-label', /^[a-z]+ \d+ [a-zé]+, Corps entier A/);
	await done.tap();
	await expect(page.getByTestId('day-detail')).toContainText('Corps entier A');
	await expect(page.getByTestId('session-detail')).toHaveCount(1);

	const empty = page.locator('[data-testid="cal-day"][data-state="none"]:not(.future)').first();
	if (await empty.count()) {
		await empty.tap();
		await expect(page.getByTestId('day-empty')).toHaveText('Aucune séance ce jour-là.');
	}

	const month = await title.textContent();
	await page.getByTestId('cal-prev').tap();
	await expect(title).not.toHaveText(month!);
	await page.getByTestId('cal-next').tap();
	await expect(title).toHaveText(month!);

	// swipe right: previous month
	const grid = page.getByTestId('calendar');
	const g = (await grid.boundingBox())!;
	const y = g.y + g.height / 2;
	await grid.dispatchEvent('pointerdown', { clientX: g.x + 40, clientY: y, pointerType: 'touch' });
	await grid.dispatchEvent('pointerup', {
		clientX: g.x + 240,
		clientY: y + 10,
		pointerType: 'touch'
	});
	await expect(title).not.toHaveText(month!);
	await expectTargets(page);
	await expectTextSizes(page);
	expect(errors).toEqual([]);
});
