import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers-l10';
import { watch } from './helpers-l11';

test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-14T10:00:00'));
});

async function openSheet(page: Page) {
	await page.goto('/aujourdhui');
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	const first = page.getByTestId('prep-item').first();
	await expect(first).toBeVisible();
	// Wait for the sheet entry animation to settle before using raw mouse coordinates.
	let prev = -1;
	await expect
		.poll(async () => {
			const y = (await first.boundingBox())?.y ?? -2;
			const settled = y === prev && y < 800;
			prev = y;
			return settled;
		})
		.toBe(true);
}

const names = (page: Page) =>
	page.getByTestId('prep-item').getByTestId('sheet-row').allInnerTexts();

async function swipe(page: Page, index: number, fraction: number) {
	const box = await page.getByTestId('prep-item').nth(index).getByTestId('sheet-row').boundingBox();
	if (!box) throw new Error('no row');
	const y = box.y + box.height / 2;
	const x0 = box.x + box.width * (fraction < 0 ? 0.8 : 0.2);
	await page.mouse.move(x0, y);
	await page.mouse.down();
	await page.mouse.move(x0 + box.width * fraction, y, { steps: 12 });
	await page.mouse.up();
}

test('Proposer une autre séance change la liste', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await openSheet(page);
	const before = await names(page);
	await page.getByTestId('regenerate').tap();
	await expect.poll(async () => (await names(page)).join('|')).not.toBe(before.join('|'));
	expect(errors).toEqual([]);
});

test('Balayage à gauche retire (annulable), à droite ou court : rien', async ({ page }) => {
	await onboard(page);
	await openSheet(page);
	const before = await names(page);
	const n = before.length;

	await swipe(page, 0, -0.1);
	await swipe(page, 0, 0.6);
	expect(await names(page)).toEqual(before);
	await expect(page.getByTestId('removed-row')).toHaveCount(0);

	await swipe(page, 1, -0.6);
	await expect(page.getByTestId('prep-item')).toHaveCount(n - 1);
	await expect(page.getByTestId('removed-row')).toHaveCount(1);
	await expect(page.getByTestId('removed-row')).toContainText(before[1].split('\n')[0]);
	await expect(page.getByTestId('sheet-live')).toContainText('retiré');
	await expect(page.getByTestId('edit-panel')).toHaveCount(0);
	await expect(page.getByTestId('why-sheet')).toHaveCount(0);
	await page.getByTestId('edit-undo').tap();
	await expect(page.getByTestId('prep-item')).toHaveCount(n);
	expect(await names(page)).toEqual(before);

	// « Remettre » gives the same way back once « Annuler » is gone
	await swipe(page, 1, -0.6);
	await page.getByTestId('restore').tap();
	await expect(page.getByTestId('prep-item')).toHaveCount(n);
});

test('La poignée déplace la première ligne sous la deuxième', async ({ page }) => {
	await onboard(page);
	await openSheet(page);
	const before = await names(page);
	const handle = await page.getByTestId('drag-handle').first().boundingBox();
	const second = await page.getByTestId('prep-item').nth(1).boundingBox();
	if (!handle || !second) throw new Error('no box');
	const x = handle.x + handle.width / 2;
	await page.mouse.move(x, handle.y + handle.height / 2);
	await page.mouse.down();
	await page.mouse.move(x, second.y + second.height * 0.8, { steps: 10 });
	await page.mouse.up();
	await expect.poll(async () => (await names(page)).slice(0, 2)).toEqual([before[1], before[0]]);
});
