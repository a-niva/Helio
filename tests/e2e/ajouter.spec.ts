import { expect, test, type Page } from '@playwright/test';
import { expectTargets, readEvents, seed, seedEvents, watch } from './helpers-l12';

test.use({ hasTouch: true });

const NOW = new Date('2026-12-14T10:00:00');

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(NOW);
});

async function addFirstExercise(page: Page) {
	await page.getByTestId('past-add').tap();
	const picker = page.getByTestId('past-picker');
	await picker.getByTestId('past-pick-row').first().tap();
	await expect(page.getByTestId('past-exercise')).toHaveCount(1);
}

const noOverflow = async (page: Page) =>
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);

test('records yesterday session without a keyboard and shows it in the history', async ({
	page
}) => {
	const errors = watch(page);
	await page.setViewportSize({ width: 360, height: 740 });
	await seed(page, seedEvents(NOW.getTime()), '/historique');
	await page.getByTestId('add-past').tap();
	await expect(page).toHaveURL(/\/ajouter/);
	await page.getByTestId('past-day-2026-12-13').tap();
	await addFirstExercise(page);
	const sets = await page.getByTestId('past-set').count();
	await page.getByTestId('past-add-set').tap();
	await expect(page.getByTestId('past-set')).toHaveCount(sets + 1);
	await page.getByTestId('past-remove-set').first().tap();
	await expect(page.getByTestId('past-set')).toHaveCount(sets);
	await noOverflow(page);
	await expectTargets(page);

	await page.getByTestId('past-save').tap();
	await expect(page).toHaveURL(/\/historique\?s=past-/);
	await expect(page.getByTestId('session-detail')).toContainText('Séance libre');

	const events = await readEvents(page);
	const start = (events as unknown as { type: string; at: number; payload: unknown }[]).find(
		(e) =>
			e.type === 'SessionStarted' &&
			(e.payload as { sessionId: string }).sessionId.startsWith('past-')
	)!;
	expect(new Date(start.at).getHours()).toBe(18);
	expect(new Date(start.at).getDate()).toBe(13);
	expect(errors).toEqual([]);
});

test('the toast takes the added session back', async ({ page }) => {
	await seed(page, seedEvents(NOW.getTime()), '/ajouter');
	await addFirstExercise(page);
	await page.getByTestId('past-save').tap();
	await expect(page.getByTestId('toast')).toContainText('Séance ajoutée');
	await page.getByTestId('toast-undo').tap();
	await expect(page.getByTestId('session-detail')).not.toContainText('Séance libre');
});

test('a recent calendar day is prefilled', async ({ page }) => {
	await seed(page, seedEvents(NOW.getTime()), '/historique');
	await page.locator('[data-testid="cal-day"][data-day="10"]').tap();
	await page.getByTestId('add-past').tap();
	await expect(page).toHaveURL(/\/ajouter\?jour=2026-12-10/);
	await expect(page.getByTestId('past-when')).toContainText('10');
});
