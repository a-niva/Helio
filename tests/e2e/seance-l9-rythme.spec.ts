import { expect, test, type Page } from '@playwright/test';
import { noOverflow, watch, stayInHand } from './seance-helpers';

const WORDS = ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

async function boot(page: Page, posture: 'hand' | 'posed' = 'hand') {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.addInitScript(() => {
		(window as unknown as Record<string, unknown>).__HELIO_E2E__ = true;
		localStorage.setItem('helio.mic', 'granted');
	});
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await page.clock.pauseAt(new Date('2026-12-15T18:00:05'));
	await page.goto('/seance?plan=compact');
	await expect(page.getByTestId('start-demo')).toBeVisible();
	if (posture === 'hand') await stayInHand(page);
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture && !!window.__helioFakeVoice);
	if (posture === 'posed') {
		await page.getByTestId('set-start').click();
		await page.evaluate(() => window.__helioFakePosture!.set('posed'));
		await expect(page.getByTestId('set-posed')).toBeVisible();
		await page.clock.runFor(1600);
	}
}

const say = (page: Page, text: string, final = false) =>
	page.evaluate(
		([t, f]) => window.__helioFakeVoice!.emit(t as string, f as boolean),
		[text, final]
	);

/** 10 reps counted one by one: 2 s apart, the last three 3 s apart, then « stop ». */
async function countTen(page: Page) {
	for (let i = 0; i < 10; i++) {
		await say(page, WORDS.slice(0, i + 1).join(' '));
		if (i < 9) await page.clock.runFor(i >= 6 ? 3000 : 2000);
	}
	await page.clock.runFor(300);
	await say(page, `${WORDS.join(' ')} stop`, true);
}

test('rythme : série de 10 reps comptée à la voix, repos en main : graphique et phrase, rien ne se chevauche', async ({
	page
}) => {
	const { errors } = watch(page);
	await boot(page);
	await countTen(page);
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	const block = page.getByTestId('rhythm-block');
	await expect(block).toBeVisible();
	await expect(page.getByTestId('rhythm-figure')).toHaveText(/^\+\d+\u00a0% sur la fin$/);
	await expect(block).toContainText('RYTHME');
	await expect(page.getByTestId('rhythm-legend')).toContainText('rythme constant');
	const size = await page.getByTestId('rest-timer').evaluate((el) => getComputedStyle(el).fontSize);
	expect(size).toBe('120px');
	await page.waitForTimeout(600); // the banner band finishes its height transition
	const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
	const b = await box('rhythm-block');
	const next = await box('rest-next');
	const dock = (await page.getByTestId('rest-skip').boundingBox())!;
	const timer = await box('rest-timer');
	expect(timer.y + timer.height).toBeLessThanOrEqual(b.y + 1);
	expect(b.y + b.height).toBeLessThanOrEqual(next.y + 1);
	expect(next.y + next.height).toBeLessThanOrEqual(dock.y);
	await noOverflow(page, 'rest-hand');
	// scrub: value-first bubble
	const plot = page.getByTestId('rhythm-chart');
	const pb = (await plot.boundingBox())!;
	await page.mouse.move(pb.x + pb.width - 30, pb.y + 30);
	await page.mouse.down();
	await expect(page.getByTestId('rhythm-tip')).toContainText(/^\+\d,\d\s?s/);
	await page.mouse.up();
	await page.clock.runFor(2100);
	await expect(page.getByTestId('rhythm-tip')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('rythme : série validée au toucher, aucun graphique et le minuteur reste à 150 px', async ({
	page
}) => {
	await boot(page);
	await page.getByTestId('set-done').click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await expect(page.getByTestId('rhythm-block')).toHaveCount(0);
	const size = await page.getByTestId('rest-timer').evaluate((el) => getComputedStyle(el).fontSize);
	expect(size).toBe('150px');
});

test('rythme : repos posé après une série comptée, variante posée sans débordement', async ({
	page
}) => {
	await boot(page, 'posed');
	await countTen(page);
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	const block = page.getByTestId('rhythm-block');
	await expect(block).toBeVisible();
	await expect(page.getByTestId('rhythm-chart')).toHaveAttribute('data-variant', 'posed');
	await expect(page.getByTestId('rhythm-figure')).toContainText('sur la fin');
	const b = (await block.boundingBox())!;
	const next = (await page.getByTestId('rest-next').boundingBox())!;
	expect(b.y + b.height).toBeLessThanOrEqual(next.y + 1);
	await noOverflow(page, 'rest-posed');
	// no scrub in posed
	const pb = (await page.getByTestId('rhythm-chart').boundingBox())!;
	await page.mouse.click(pb.x + pb.width - 30, pb.y + 30);
	await expect(page.getByTestId('rhythm-tip')).toHaveCount(0);
});
