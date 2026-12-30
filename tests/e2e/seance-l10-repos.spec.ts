import { expect, test, type Page } from '@playwright/test';
import { journal, noOverflow, watch, stayInHand } from './seance-helpers';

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

/** Seconds planned for the rest in progress, read from the timer at its start. */
async function plannedS(page: Page) {
	const t = (await page.getByTestId('rest-timer').textContent())!;
	const [, m, s] = t.match(/(\d+):(\d\d)/)!.map(Number);
	return m * 60 + s;
}

async function toRest(page: Page) {
	await page.getByTestId('set-done').click();
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	return plannedS(page);
}

test('repos : à 0 l’écran reste, le bouton devient jaune, à +0:30 le compteur file et actualS est réel', async ({
	page
}) => {
	const { errors } = watch(page);
	await boot(page);
	const planned = await toRest(page);
	const btn = page.getByTestId('rest-skip');
	await expect(btn).toHaveText('Démarrer maintenant');
	await expect(btn).toHaveClass(/ghost/);
	await expect(page.getByTestId('rest-label')).toHaveText('REPOS');
	await page.clock.runFor(planned * 1000 + 1500);
	await expect(page.getByTestId('rest-hand')).toBeVisible();
	await expect(btn).toHaveText('Démarrer la série');
	await expect(btn).toHaveClass(/primary/);
	await expect(page.getByTestId('rest-label')).toHaveText('PRÊT QUAND TU L’ES');
	await expect(page.getByTestId('rest-sub')).toHaveText(
		'Prends ton temps, le coach en tient compte.'
	);
	await page.clock.runFor(29_000);
	await expect(page.getByTestId('rest-timer')).toHaveText('+0:30');
	await noOverflow(page, 'rest-hand');
	await btn.click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	const ended = (await journal(page, 'RestEnded'))[0].payload;
	expect(ended.actualS as number).toBeGreaterThanOrEqual(planned + 30);
	expect(ended.skipped).toBe(false);
	expect(errors).toEqual([]);
});

test('repos : après 5 minutes, une ligne discrète parle de la pause', async ({ page }) => {
	await boot(page);
	const planned = await toRest(page);
	await page.clock.runFor((planned + 301) * 1000);
	await expect(page.getByTestId('rest-sub')).toHaveText(
		'Longue pause ? Touche Pause, rien n’est perdu.'
	);
});

test('repos : un démarrage anticipé écrit skipped: false et la durée réelle', async ({ page }) => {
	await boot(page);
	await toRest(page);
	await page.clock.runFor(7000);
	await page.getByTestId('rest-skip').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	const ended = (await journal(page, 'RestEnded'))[0].payload;
	expect(ended.skipped).toBe(false);
	expect(ended.actualS as number).toBeGreaterThanOrEqual(7);
});

test('repos posé : « un » à +0:10 démarre la série et le compteur vaut 1, « trois » est ignoré', async ({
	page
}) => {
	await boot(page, 'posed');
	for (let i = 0; i < 3; i++) {
		await say(page, WORDS.slice(0, i + 1).join(' '));
		await page.clock.runFor(1500);
	}
	await say(page, 'un deux trois stop', true);
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	const planned = await plannedS(page);
	await page.clock.runFor((planned + 10) * 1000);
	await expect(page.getByTestId('rest-rule')).toBeVisible();
	await say(page, 'trois', true);
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	await say(page, 'un');
	await expect(page.getByTestId('set-posed')).toBeVisible();
	await expect(page.getByTestId('set-posed')).toContainText(/\b1\b/);
	const ended = (await journal(page, 'RestEnded'))[0].payload;
	expect(ended.skipped).toBe(false);
});

test('repos posé : la ligne Annuler ne recouvre pas l’aide vocale (360 × 780)', async ({
	page
}) => {
	await boot(page, 'posed');
	await say(page, 'un deux trois', false);
	await page.clock.runFor(1500);
	await say(page, 'un deux trois stop', true);
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	await expect(page.getByTestId('notice-line')).toContainText(/Série 1/);
	await page.waitForTimeout(700);
	const { footBottom, toastTop, nextBottom } = await page.evaluate(() => {
		const q = (id: string) =>
			document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
		return {
			toastTop: q('notice-line').top,
			footBottom: q('voice-footer').bottom,
			nextBottom: q('rest-next').bottom
		};
	});
	expect(toastTop).toBeGreaterThanOrEqual(nextBottom - 1);
	// the voice footer ends where the banner starts
	expect(footBottom).toBeLessThanOrEqual(toastTop + 1);
	await expect(page.getByTestId('notice-line')).toContainText('Série 1');
	await expect(page.getByTestId('voice-footer')).toContainText(
		'Dis « un » ou « go » pour démarrer.'
	);
});
