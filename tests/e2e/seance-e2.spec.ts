import { expect, test, type Page } from '@playwright/test';
import { finishSet, skip, watch } from './seance-helpers';

async function boot(page: Page, plan: 'compact' | 'long' = 'compact') {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.addInitScript(() => {
		(window as unknown as Record<string, unknown>).__HELIO_E2E__ = true;
		localStorage.setItem('helio.mic', 'granted');
	});
	await page.goto(`/seance?plan=${plan}`);
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture && !!window.__helioFakeVoice);
}

const box = (page: Page, id: string) => page.getByTestId(id).boundingBox();

test('E2 R3 : la ligne de confirmation ne recoupe aucun bouton du dock (S04, 360 × 780)', async ({
	page
}) => {
	const { errors } = watch(page);
	await boot(page, 'long');
	// the second exercise has a load: « Régler » may show; the first set always has « ⋯ » and « Série faite »
	await finishSet(page);
	await skip(page).click();
	await page.getByTestId('hand-mode').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(page.getByTestId('notice-line')).toContainText(/Série 1/);
	const toast = (await box(page, 'notice-line'))!;
	// the line is a fixed 56 px band of the layout, with or without text
	expect(Math.round(toast.height)).toBe(56);
	for (const id of ['more', 'loading-open', 'set-done']) {
		const b = page.getByTestId(id);
		if (!(await b.count())) continue;
		const r = (await b.boundingBox())!;
		const apart = toast.y + toast.height <= r.y + 0.5 || r.y + r.height <= toast.y + 0.5;
		expect(apart, `${id} is covered by the notice line`).toBe(true);
	}
	expect(errors).toEqual([]);
});

test('E2 R8 : « Soulevé de terre roumain haltères » tient sur 2 lignes en séance (S04)', async ({
	page
}) => {
	await boot(page, 'long');
	const t = page.getByTestId('exercise-title');
	await expect(t).toContainText('Soulevé de terre roumain haltères');
	const m = await t.evaluate((el) => {
		const cs = getComputedStyle(el);
		const size = parseFloat(cs.fontSize);
		return {
			size,
			lines: Math.round(el.scrollHeight / size),
			over: el.scrollWidth - el.clientWidth
		};
	});
	expect(m.lines).toBeLessThanOrEqual(2);
	expect(m.size).toBeGreaterThanOrEqual(32);
	expect(m.over).toBeLessThanOrEqual(0);
});

test('E2 R8 : le nom long reste sur 2 lignes en mode posé (S05)', async ({ page }) => {
	await boot(page, 'long');
	await page.getByTestId('set-start').click();
	await page.evaluate(() => window.__helioFakePosture!.set('posed'));
	await expect(page.getByTestId('set-posed')).toBeVisible();
	const t = page.getByTestId('posed-context').locator('.ft-root');
	await expect(t).toContainText('Soulevé de terre roumain haltères');
	const lines = await t.evaluate((el) =>
		Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).fontSize))
	);
	expect(lines).toBeLessThanOrEqual(2);
});
