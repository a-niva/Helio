import { expect, test } from '@playwright/test';
import { expectTargets, expectTextSizes, readEvents, seed, seedEvents, watch } from './helpers-l12';

test.use({ hasTouch: true });

test('12-3 historique sans séance : Skeleton + texte d’état vide', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/historique');
	await expect(page.getByTestId('history-empty')).toBeVisible();
	await expect(page.getByTestId('skeleton')).toBeVisible();
	await expect(page.getByTestId('history-empty')).toContainText('Tes séances apparaîtront ici.');
	await expectTargets(page);
	expect(errors).toEqual([]);
});

test('Progrès avec moins de 3 séances : Skeleton', async ({ page }) => {
	await page.goto('/progres');
	await expect(page.getByTestId('progres-empty')).toBeVisible();
	await expect(page.getByTestId('skeleton')).toBeVisible();
});

test('Progrès : 4 questions, phrase-réponse avant le graphique, courbe, records ◆, tableau', async ({
	page
}) => {
	const errors = watch(page);
	await seed(page, seedEvents());
	await expect(page.getByTestId('progres')).toBeVisible();
	for (const q of ['progress', 'balance', 'regular', 'coach']) {
		await expect(page.getByTestId(`q-${q}`)).toBeVisible();
		await expect(page.getByTestId(`q-${q}-answer`)).not.toBeEmpty();
		const h = (await page.getByTestId(`q-${q}-toggle`).boundingBox())!.height;
		expect(h).toBeGreaterThanOrEqual(56);
	}
	// first question is open: the answer comes before the chart, in the DOM
	const answerFirst = await page.evaluate(() => {
		const a = document.querySelector('[data-testid="q-progress-answer"]')!;
		const c = document.querySelector('[data-testid="progress-chart"]')!;
		return !!(a.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
	});
	expect(answerFirst).toBe(true);
	await page.getByTestId('pill-goblet-squat').tap();
	await expect(page.getByTestId('q-progress-answer')).toContainText('force estimée');
	await expect(page.getByTestId('chart-band')).toBeVisible();
	expect(await page.getByTestId('chart-record').count()).toBeGreaterThan(0);

	// bodyweight exercise: best set in reps
	await page.getByTestId('pill-push-up').tap();
	await expect(page.getByTestId('q-progress-answer')).toContainText('meilleure série');
	await expect(page.getByTestId('q-progress-answer')).toContainText('reps');

	// 12-2: grayscale, the record is still a diamond (a path), distinct from the round dots
	await page.addStyleTag({ content: 'body { filter: grayscale(1); }' });
	const rec = page.getByTestId('chart-record').first();
	await expect(rec).toBeVisible();
	expect(await rec.evaluate((el) => el.tagName)).toBe('path');
	expect(await page.locator('[data-testid="progress-chart"] circle').count()).toBeGreaterThan(0);

	await page.getByTestId('q-progress-table').tap();
	await expect(page.getByTestId('progress-table')).toBeVisible();
	await page.getByTestId('q-progress-table').tap();
	await expect(page.getByTestId('progress-chart')).toBeVisible();

	// folded: sentence + 64 × 24 mini-curve
	await page.getByTestId('q-progress-toggle').tap();
	await expect(page.getByTestId('progress-chart')).toHaveCount(0);
	const spark = await page.locator('[data-testid="q-progress"] svg.spark').boundingBox();
	expect(Math.round(spark!.width)).toBe(64);
	expect(Math.round(spark!.height)).toBe(24);

	await page.getByTestId('q-regular-toggle').tap();
	await expect(page.getByTestId('weeks-grid')).toBeVisible();
	await page.getByTestId('q-coach-toggle').tap();
	await expect(page.getByTestId('q-coach-answer')).toContainText('60');
	await expect(page.getByTestId('coach-bars')).toBeVisible();
	await page.getByTestId('q-balance-toggle').tap();
	await expect(page.getByTestId('q-balance')).toBeVisible();

	await expectTargets(page);
	await expectTextSizes(page);
	expect(errors).toEqual([]);
});

test('Progrès en thème clair : graphique visible', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await seed(page, seedEvents());
	await expect(page.getByTestId('progress-chart')).toBeVisible();
	await expectTextSizes(page);
});

test('Historique : détail, correction (SetCorrected), suppression annulable', async ({ page }) => {
	const errors = watch(page);
	await seed(page, seedEvents(), '/historique');
	const rows = page.getByTestId('session-row');
	await expect(rows).toHaveCount(16);
	await expect(page.getByTestId('session-records').first()).toBeVisible();
	await expectTargets(page);

	await rows.first().tap();
	await expect(page.getByTestId('session-detail')).toBeVisible();
	await expectTargets(page);
	const before = (await readEvents(page)).filter((e) => e.type === 'SetCorrected').length;
	await page.getByTestId('correct').first().tap();
	await expect(page.getByTestId('save-corrections')).toBeVisible();
	await expectTargets(page);
	await page.getByTestId('stepper-inc').first().tap();
	await page.getByTestId('save-corrections').tap();
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'SetCorrected').length)
		.toBe(before + 1);
	const last = (await readEvents(page)).filter((e) => e.type === 'SetCorrected').at(-1)!;
	expect(last.payload).toMatchObject({ channel: 'tap' });
	expect(Object.keys((last.payload as { patch: object }).patch)).toEqual(['reps']);

	// delete, then undo: nothing is written
	await page.getByTestId('delete-session').tap();
	await expect(rows).toHaveCount(15);
	await page.getByTestId('toast-undo').tap();
	await expect(rows).toHaveCount(16);
	expect((await readEvents(page)).filter((e) => e.type === 'SetUndone')).toHaveLength(0);

	// delete for good: sets undone once the 5 s window closes
	await rows.first().tap();
	await page.getByTestId('delete-session').tap();
	await expect(rows).toHaveCount(15);
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'SetUndone').length, {
			timeout: 10_000
		})
		.toBeGreaterThan(0);
	await expect(rows).toHaveCount(15);
	expect(errors).toEqual([]);
});

test('Bibliothèque : faisable chez moi par défaut, recherche, muscle, tap → fiche', async ({
	page
}) => {
	const errors = watch(page);
	await seed(page, seedEvents(), '/bibliotheque');
	const feasible = page.getByTestId('filter-feasible');
	await expect(feasible).toHaveAttribute('aria-checked', 'true');
	const count = async () => await page.getByTestId('library-row').count();
	const withFilter = await count();
	await feasible.tap();
	await expect(feasible).toHaveAttribute('aria-checked', 'false');
	expect(await count()).toBeGreaterThan(withFilter);
	await feasible.tap();

	await page.getByTestId('filter-quads').tap();
	for (const m of await page.locator('[data-testid="library-row"] .muscle').allTextContents())
		expect(m.length).toBeGreaterThan(0);
	await page.getByTestId('search').fill('gobelet');
	await expect(page.getByTestId('library-row')).toHaveCount(1);
	await expectTargets(page);
	await expectTextSizes(page);
	await page.getByTestId('search').fill('zzzz');
	await expect(page.getByTestId('library-empty')).toBeVisible();
	await page.getByTestId('search').fill('gobelet');
	await page.getByTestId('library-row').tap();
	await expect(page).toHaveURL(/\/exercice\?id=goblet-squat$/);
	await expect(page.getByTestId('title')).toContainText('Squat gobelet');
	expect(errors).toEqual([]);
});

test('Fiche exercice : meilleure série, séances, ◆, Ne plus ajuster → CoachOverride', async ({
	page
}) => {
	const errors = watch(page);
	await seed(page, seedEvents(), '/exercice?id=goblet-squat');
	await expect(page.getByTestId('muscles')).toContainText('Cuisses');
	await expect(page.getByTestId('mode')).toContainText('Haltères');
	await expect(page.getByTestId('best-set')).toContainText('20');
	await expect(page.getByTestId('session-count')).toHaveText('8');
	await expect(page.getByTestId('cue')).not.toBeEmpty();
	expect(await page.getByTestId('recent-row').count()).toBe(5);
	await expectTargets(page);
	await expectTextSizes(page);

	const lock = page.getByTestId('lock');
	await expect(lock).toHaveAttribute('aria-checked', 'false');
	await lock.tap();
	await expect(lock).toHaveAttribute('aria-checked', 'true');
	const ov = (await readEvents(page)).filter((e) => e.type === 'CoachOverride');
	expect(ov.at(-1)!.payload).toEqual({ exerciseId: 'goblet-squat', locked: true });
	await lock.tap();
	await expect(lock).toHaveAttribute('aria-checked', 'false');
	expect(errors).toEqual([]);
});

test('Progrès → Historique et Bibliothèque par les liens', async ({ page }) => {
	await seed(page, seedEvents());
	await page.getByTestId('link-historique').tap();
	await expect(page).toHaveURL(/\/historique$/);
	await page.goto('/progres');
	await page.getByTestId('link-bibliotheque').tap();
	await expect(page).toHaveURL(/\/bibliotheque$/);
});

test('la flèche retour ramène à Progrès depuis la Bibliothèque', async ({ page }) => {
	await seed(page, seedEvents());
	await page.getByTestId('link-bibliotheque').tap();
	await expect(page).toHaveURL(/\/bibliotheque$/);
	await page.getByTestId('back').tap();
	await expect(page).toHaveURL(/\/progres$/);
});

test('ouverture directe de l’historique : la flèche mène à Progrès', async ({ page }) => {
	await page.goto('/historique');
	await page.getByTestId('back').tap();
	await expect(page).toHaveURL(/\/progres$/);
});
