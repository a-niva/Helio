import { expect, test, type Page } from '@playwright/test';

function watch(page: Page) {
	const errors: string[] = [];
	const dialogs: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('dialog', (d) => {
		dialogs.push(d.message());
		void d.dismiss();
	});
	void page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
	return { errors, dialogs };
}

const validate = (page: Page) => page.getByRole('button', { name: 'Série faite' }).last();
const skipRest = (page: Page) => page.getByRole('button', { name: 'Passer', exact: true });
const ring = (page: Page) => page.getByRole('timer');

async function shot(page: Page, name: string) {
	await page.screenshot({ path: `test-results/shots/${name}.png` });
}

test('séance de démonstration complète au tap', async ({ page }) => {
	const { errors, dialogs } = watch(page);
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await page.clock.pauseAt(new Date('2026-12-15T18:00:05'));
	await page.goto('/seance');

	await page.getByRole('button', { name: 'Démarrer la séance de démonstration' }).click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
	await shot(page, 's04-pompes');

	// Série 1 : validation puis annulation dans les 5 s, retour sur la même série.
	await validate(page).click();
	await expect(ring(page)).toBeVisible();
	await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
	await expect(page.getByRole('listitem').filter({ hasText: 'en cours' })).toContainText('S1');

	// Validée à nouveau, puis corrigée (12 -> 13) pendant le repos.
	await validate(page).click();
	await expect(ring(page)).toContainText('1:15');
	await page.getByRole('button', { name: 'Corriger' }).click();
	await page.getByRole('button', { name: 'Plus une répétition' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByText('13 reps')).toBeVisible();
	await page.clock.runFor(20_000);
	await expect(ring(page)).toContainText('0:55');
	await shot(page, 's07-repos');

	// Repos passé, puis les trois autres séries de pompes.
	await skipRest(page).click();
	for (let i = 2; i <= 4; i++) {
		await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();
		await validate(page).click();
		await expect(page.getByRole('button', { name: 'Passer', exact: true })).toBeVisible();
		if (i < 4) await skipRest(page).click();
	}

	// Repos qui finit seul : le prochain exercice démarre sans toucher.
	await page.clock.runFor(76_000);
	await expect(page.getByRole('heading', { name: 'Squat gobelet' })).toBeVisible();

	// Squat : charge montée au maximum (24 kg) pour la première série, feuille de chargement au repos.
	await page.getByRole('button', { name: 'Plus de charge' }).click();
	await page.getByRole('button', { name: 'Plus de charge' }).click();
	await expect(page.getByRole('button', { name: 'Plus de charge' })).toBeDisabled();
	await expect(page.getByText('max de ton matériel')).toBeVisible();
	await shot(page, 's04-squat');
	await validate(page).click();
	await expect(page.getByTestId('loading-panel')).toContainText('24 → 20 kg');
	await skipRest(page).click();
	for (let i = 2; i <= 3; i++) {
		await validate(page).click();
		if (i < 3) await skipRest(page).click();
	}
	await skipRest(page).click();

	// Rowing : 3 séries.
	await expect(page.getByRole('heading', { name: 'Rowing un bras haltère' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Plus de charge' })).toBeEnabled();
	for (let i = 1; i <= 3; i++) {
		await validate(page).click();
		await skipRest(page).click();
	}

	// Gainage : tap, décompte 3-2-1, chrono, tap.
	for (let i = 1; i <= 3; i++) {
		await expect(
			page.getByRole('heading', { name: 'Planche' }).or(page.getByText('Planche').first())
		).toBeVisible();
		await page.getByRole('button', { name: 'Lancer le chrono' }).click();
		await expect(page.getByTestId('hold-countdown')).toHaveText('3');
		if (i === 1) await shot(page, 's06-decompte');
		await page.clock.runFor(3100);
		await page.clock.runFor(12_000);
		await page.getByRole('button', { name: 'Arrêter le chrono' }).click();
		if (i < 3) await skipRest(page).click();
	}

	// Bilan.
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByText('séries', { exact: true })).toBeVisible();
	await expect(page.getByText('13', { exact: true })).toBeVisible();
	await shot(page, 's11-bilan');
	await page.getByRole('radio', { name: 'Correct' }).click();
	await page.getByRole('button', { name: 'Terminer' }).click();
	await expect(page).toHaveURL(/\/$/);

	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('rechargement au milieu du repos : reprise au bon endroit', async ({ page }) => {
	const { errors, dialogs } = watch(page);
	await page.goto('/seance');
	await page.getByRole('button', { name: 'Démarrer la séance de démonstration' }).click();
	await validate(page).click();
	await skipRest(page).click();
	await validate(page).click();
	await expect(ring(page)).toBeVisible();

	await page.reload();
	await expect(ring(page)).toBeVisible();
	await expect(page.getByText('Ensuite · Pompes · série 3/4')).toBeVisible();
	await expect(page.getByText('Pompes', { exact: false }).first()).toBeVisible();
	const label = (await ring(page).getAttribute('aria-label')) ?? '';
	expect(label).toMatch(/Repos : 1:(1[0-5]|0\d) restant sur 1:15/);

	// Le plan de séance reflète les deux séries faites.
	await page.getByRole('button', { name: 'Plan de séance' }).click();
	await expect(page.getByText('2/4 · en cours')).toBeVisible();
	await page.keyboard.press('Escape');

	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});

test('passer un exercice puis le reprendre, et abandonner avec annulation', async ({ page }) => {
	const { errors, dialogs } = watch(page);
	await page.goto('/seance');
	await page.getByRole('button', { name: 'Démarrer la séance de démonstration' }).click();
	await page.getByRole('button', { name: 'Plan de séance' }).click();
	await page.getByRole('button', { name: 'Passer Pompes' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('heading', { name: 'Squat gobelet' })).toBeVisible();
	await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();

	await page.getByRole('button', { name: 'Plan de séance' }).click();
	await page.getByRole('button', { name: 'Abandonner la séance' }).click();
	await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
	await expect(page.getByRole('heading', { name: 'Pompes' })).toBeVisible();

	expect(dialogs).toEqual([]);
	expect(errors).toEqual([]);
});
