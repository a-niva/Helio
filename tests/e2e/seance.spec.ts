import { expect, test, type Page } from '@playwright/test';
import {
	doSet,
	holdPress,
	laterMic,
	skip,
	watch,
	moveToTop,
	finishSet,
	stayInHand
} from './seance-helpers';

const ring = (page: Page) => page.getByTestId('rest-timer');

async function shot(page: Page, name: string) {
	await page.screenshot({ path: `test-results/shots/${name}.png` });
}

test('séance de démonstration complète au tap', async ({ page }) => {
	const { errors, dialogs } = watch(page);
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await page.clock.pauseAt(new Date('2026-12-15T18:00:05'));
	await laterMic(page);
	await page.goto('/seance?plan=full');
	await expect(page.getByTestId('start-demo')).toBeVisible();
	await stayInHand(page);
	await page.getByTestId('start-demo').click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
	await shot(page, 's04-pompes');

	// Série 1 validée puis annulée, puis validée et corrigée pendant le repos.
	await finishSet(page);
	await expect(ring(page)).toBeVisible();
	await page.getByTestId('notice-undo').click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
	await finishSet(page);
	await page.clock.runFor(6000);
	await page.getByTestId('notice-fix').click();
	await page.getByRole('button', { name: 'Plus une répétition' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('notice-line')).toContainText('13');
	await page.clock.runFor(14_000);
	await expect(ring(page)).toContainText('0:55');
	await shot(page, 's07-repos');
	await skip(page).click();
	for (let i = 2; i <= 4; i++) {
		await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
		await doSet(page, { keepRest: i === 4 });
	}

	// Transition S23, puis le repos atteint 0 sans enchaîner : on démarre explicitement.
	await expect(page.getByTestId('transition-screen')).toBeVisible();
	await shot(page, 's23-transition');
	await page.clock.runFor(106_000);
	await expect(page.getByTestId('transition-screen')).toBeVisible();
	await expect(skip(page)).toHaveText('Démarrer la série');
	await skip(page).click();
	await expect(page.getByRole('heading', { name: 'Squat gobelet' })).toBeVisible();

	// Squat : charge au maximum (24 kg), feuille de chargement au repos.
	const plus = page.getByRole('button', { name: 'Plus de charge' });
	await plus.click();
	await plus.click();
	await expect(plus).toHaveAttribute('aria-disabled', 'true');
	await shot(page, 's04-squat');
	await finishSet(page);
	// the load chosen for this set holds for the next one: nothing to change on the bar
	await expect(page.getByTestId('rest-next')).toContainText('24');
	await expect(page.getByTestId('loading-panel')).toHaveCount(0);
	await skip(page).click();
	await doSet(page);
	await doSet(page, { keepRest: true });
	await skip(page).click();

	// Rowing : 3 séries de 2 côtés.
	await expect(page.getByRole('heading', { name: 'Rowing un bras haltère' })).toBeVisible();
	for (let i = 1; i <= 3; i++) await doSet(page);

	// Gainage : tap, décompte 3-2-1, chrono, tap.
	for (let i = 1; i <= 3; i++) {
		await holdPress(page, page.getByRole('button', { name: 'Lancer le chrono' }), { clock: true });
		await expect(page.getByTestId('hold-countdown')).toHaveText('3');
		await page.clock.runFor(3100);
		await page.clock.runFor(12_000);
		await holdPress(page, page.getByRole('button', { name: 'Arrêter le chrono' }), { clock: true });
		if (i < 3) await skip(page).click();
	}

	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('kpi')).toContainText('séries');
	await shot(page, 's11-bilan');
	await page.getByTestId('feel-ok').click();
	await page.getByTestId('bilan-finish').click();
	// The end of a session goes back to / : onboarding without a profile, Aujourd'hui otherwise.
	await expect(page).toHaveURL(/\/(onboarding|aujourdhui)$/);

	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('rechargement au milieu du repos : reprise au bon endroit', async ({ page }) => {
	const { errors, dialogs } = watch(page);
	await laterMic(page);
	await page.goto('/seance?plan=full');
	await expect(page.getByTestId('start-demo')).toBeVisible();
	await stayInHand(page);
	await page.getByTestId('start-demo').click();
	await doSet(page);
	await finishSet(page);
	await expect(ring(page)).toBeVisible();

	await page.reload();
	await expect(ring(page)).toBeVisible();
	await expect(page.getByTestId('rest-next')).toContainText('série 3');
	const label = (await ring(page).getAttribute('aria-label')) ?? '';
	expect(label).toMatch(/Repos : 1:(1[0-5]|0\d) restant sur 1:15/);
	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('plan de séance : retirer, reprendre, série bonus, monter', async ({ page }) => {
	const { errors } = watch(page);
	await laterMic(page);
	await page.goto('/seance?plan=full');
	await expect(page.getByTestId('start-demo')).toBeVisible();
	await stayInHand(page);
	await page.getByTestId('start-demo').click();
	await page.getByTestId('pause').click();
	await page.getByTestId('pause-plan').click();
	const rows = page.getByTestId('plan-row');
	const current = rows.first();
	await expect(current).toContainText('En cours');
	await current.getByTestId('sheet-row').click();
	await expect(current.getByTestId('up')).toBeHidden();
	const remove = current.getByRole('button', { name: 'Retirer Pompes' });
	expect((await remove.boundingBox())?.height).toBeGreaterThanOrEqual(44);
	await remove.click();
	await expect(page.getByTestId('plan-skipped')).toContainText('Pompes');
	await page.getByRole('button', { name: 'Reprendre Pompes' }).click();
	await expect(page.getByTestId('plan-skipped')).toHaveCount(0);
	await page.getByTestId('plan-bonus').click();

	// tuning a set rewrites the block: the row stays unfolded, the sheet stays put
	const squat = rows.filter({ hasText: 'Squat gobelet' }).first();
	await squat.getByTestId('sheet-row').click();
	const reps = squat.getByRole('group', { name: /^Reps/ });
	const was = Number.parseInt((await reps.locator('.val, strong, span').first().innerText()) || '');
	await reps.getByRole('button', { name: /^Plus/ }).click();
	await expect(reps).toContainText(String(was + 1));
	await reps.getByRole('button', { name: /^Plus/ }).click();
	await expect(reps).toContainText(String(was + 2));
	await expect(squat.getByTestId('edit-panel')).toBeVisible();
	await expect(page).toHaveURL(/\/seance/);

	// « Monter » until the plank is first: it becomes the exercise in progress
	await moveToTop(page, 'Planche');
	await page
		.getByTestId('pause-resume')
		.click()
		.catch(() => undefined);
	await expect(page.getByTestId('hold-screen')).toContainText('Planche');
	expect(errors).toEqual([]);
});

test('/seance sans séance active renvoie vers Aujourd’hui, sans écran de démo', async ({
	page
}) => {
	await page.goto('/seance');
	await expect(page).toHaveURL(/\/aujourdhui$|\/onboarding$/);
	await expect(page.getByTestId('start-demo')).toHaveCount(0);
});
