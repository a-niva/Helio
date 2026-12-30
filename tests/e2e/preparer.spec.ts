import { expect, test } from '@playwright/test';
import { onboard } from './helpers-l10';
import { laterMic } from './seance-helpers';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

// Pin a training day: on a rest day Aujourd’hui has no « Voir et ajuster la séance ».
test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-14T10:00:00'));
});

async function openSheet(page: import('@playwright/test').Page) {
	await page.goto('/aujourdhui');
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
}

test('10-3 La séance : 30 min, retirer puis remettre, démarrer', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await openSheet(page);

	await page.getByTestId('min-30').tap();
	await expect(page.getByTestId('min-30')).toHaveAttribute('aria-checked', 'true');
	const est = await page.getByTestId('estimated').textContent();
	const min = Number(/~\s*(\d+)/.exec(est ?? '')?.[1]);
	expect(min).toBeGreaterThanOrEqual(27);
	expect(min).toBeLessThanOrEqual(33);

	const items = page.getByTestId('prep-item');
	const n = await items.count();
	expect(n).toBeGreaterThan(1);
	const first = await items.first().getByTestId('sheet-row').textContent();
	await items.first().getByTestId('sheet-row').tap();
	await items.first().getByTestId('remove').tap();
	await expect(page.getByTestId('removed-zone')).toContainText('Retiré pour tenir en 30');
	await expect(page.getByTestId('restore')).toBeVisible();
	await expect(items).toHaveCount(n - 1);
	await page.getByTestId('restore').tap();
	await expect(page.getByTestId('removed-zone')).toHaveCount(0);
	await expect(items).toHaveCount(n);
	await expect(items.first().getByTestId('sheet-row')).toHaveText(first ?? '');

	await items.nth(1).getByTestId('sheet-row').tap();
	await items.nth(1).getByTestId('up').tap();
	await expect(items.nth(0).getByTestId('sheet-row')).not.toHaveText(first ?? '');
	const reordered = await items.nth(0).getByTestId('sheet-row').textContent();

	await page.getByTestId('sheet-start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();
	expect((await readEvents(page)).some((e) => e.type === 'SessionStarted')).toBe(true);
	expect(reordered).not.toBe(first);
	expect(errors).toEqual([]);
});

test('R2-10 La séance : commandes impossibles masquées, « Séance libre » en bas de feuille', async ({
	page
}) => {
	await onboard(page);
	await openSheet(page);
	const items = page.getByTestId('prep-item');
	await expect(items.first()).toBeVisible();
	// Folded rows carry no up / down / remove at all.
	await expect(page.getByTestId('up')).toHaveCount(0);
	await expect(page.getByTestId('down')).toHaveCount(0);
	await expect(page.getByTestId('remove')).toHaveCount(0);
	await items.first().getByTestId('sheet-row').tap();
	await expect(items.first().getByTestId('up')).toBeHidden();
	await expect(items.first().getByTestId('down')).toBeVisible();
	await expect(items.first().getByTestId('swap')).toBeVisible();
	await expect(items.first().getByTestId('remove')).toBeVisible();
	await items.last().getByTestId('sheet-row').tap();
	await expect(items.last().getByTestId('up')).toBeVisible();
	await expect(items.last().getByTestId('down')).toBeHidden();
	await expect(page.getByTestId('free-session')).toHaveCount(1);
	await expect(page.getByText('bientôt')).toHaveCount(0);
});

test('C1 la feuille : durée, synthèse et liste suivent les puces', async ({ page }) => {
	await onboard(page);
	await openSheet(page);
	await expect(page.getByTestId('minutes-range')).toHaveCount(0);
	await page.getByTestId('min-60').tap();
	await expect(page.getByTestId('min-60')).toHaveAttribute('aria-checked', 'true');
	const rows = page.getByTestId('sheet-row');
	const n60 = await rows.count();
	await expect(page.getByTestId('estimated')).toContainText(`${n60}\u00a0exercice`);
	await page.getByTestId('min-20').tap();
	await expect(page.getByTestId('min-20')).toHaveAttribute('aria-checked', 'true');
	await expect.poll(() => rows.count()).toBeLessThan(n60);
	const n20 = await rows.count();
	await expect(page.getByTestId('estimated')).toContainText(`${n20}\u00a0exercice`);
});

test('C1 la feuille : dock jaune visible, une seule action jaune, à 360×780', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await onboard(page);
	await openSheet(page);
	const start = page.getByTestId('sheet-start');
	await expect(start).toBeInViewport({ ratio: 1 });
	const box = await start.boundingBox();
	expect(box!.height).toBeGreaterThanOrEqual(56);
	const sum = await page.getByTestId('estimated').boundingBox();
	expect(sum!.y + sum!.height).toBeLessThan(box!.y);
	// the list scrolls inside the sheet, the dock stays put
	await page.getByTestId('sheet-row').first().tap();
	await expect(page.getByTestId('down').first()).toBeVisible();
	const bar = await page.getByTestId('down').first().boundingBox();
	expect(bar!.width).toBeGreaterThanOrEqual(44);
	expect(bar!.height).toBeGreaterThanOrEqual(44);
	await expect(start).toBeInViewport({ ratio: 1 });
});

test('C1 /preparer ouvre la feuille sur Aujourd’hui', async ({ page }) => {
	await onboard(page);
	await page.goto('/preparer');
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	await expect(page).toHaveURL(/\/aujourdhui/);
	await expect(page.getByTestId('sheet-start')).toBeVisible();
});

test('« Monter la barre » depuis une ligne dépliée : par-dessus la feuille, puis retour', async ({
	page
}) => {
	await laterMic(page);
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await page.getByTestId('exp-intermediate').tap();
	await page.getByTestId('eq-barbell-toggle').tap();
	await page.getByTestId('eq-bench-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('start').tap();
	await openSheet(page);

	const rows = page.getByTestId('sheet-row');
	const open = page.getByTestId('bar-open').first();
	for (let i = 0; i < (await rows.count()); i++) {
		await rows.nth(i).tap();
		if (await open.isVisible()) break;
	}
	await open.tap();
	await expect(page.getByTestId('bar-loader')).toBeVisible();
	// not clipped by the list underneath: its button is really on top and tappable
	await page.getByTestId('bar-done').tap();
	await expect(page.getByTestId('bar-loader')).toHaveCount(0);
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	await open.tap();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('bar-loader')).toHaveCount(0);
	await expect(page.getByTestId('session-sheet')).toBeVisible();
});
