import { expect, test } from '@playwright/test';
import { expectTargets, expectTextSizes, readEvents, seed, seedEvents, watch } from './helpers-l12';

test.use({ hasTouch: true });

test('12-3 historique sans séance : état vide et action', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/historique');
	await expect(page.getByTestId('history-empty')).toBeVisible();
	await expect(page.getByTestId('history-empty')).toContainText(
		'Chaque séance terminée s’ajoute ici.'
	);
	await expect(page.getByTestId('add-past')).toBeVisible();
	await expectTargets(page);
	expect(errors).toEqual([]);
});

test('Progrès avec moins de 3 séances : état vide et action', async ({ page }) => {
	await page.goto('/progres');
	await expect(page.getByTestId('progres-empty')).toBeVisible();
	await expect(page.getByTestId('progres-empty').getByRole('link')).toHaveText('Voir ma séance');
});

test('Progrès : 4 cartes-réponses (chiffre, phrase, mini-graphique) et vues détaillées', async ({
	page
}) => {
	const errors = watch(page);
	await seed(page, seedEvents());
	await expect(page.getByTestId('progres')).toBeVisible();
	await expect(page.getByTestId('period-3m')).toHaveAttribute('aria-checked', 'true');
	for (const q of ['progress', 'balance', 'regular', 'coach']) {
		await expect(page.getByTestId(`q-${q}`)).toBeVisible();
		await expect(page.getByTestId(`q-${q}-answer`)).not.toBeEmpty();
		await expect(page.getByTestId(`q-${q}-figure`)).not.toBeEmpty();
		const h = (await page.getByTestId(`q-${q}`).boundingBox())!.height;
		expect(h).toBeGreaterThanOrEqual(56);
	}
	// mini-charts at scale, 56 px high
	// every muscle label has its own bar (the « +n » line has none)
	const mb = page.getByTestId('mini-balance');
	expect(await mb.locator('.mb-bar').count()).toBe(await mb.locator('.mb-row').count());
	expect(await mb.locator('.mb-row').count()).toBeLessThanOrEqual(3);
	for (const id of ['mini-line', 'mini-balance', 'weeks-grid']) {
		const box = await page.getByTestId(id).boundingBox();
		expect(Math.round(box!.height)).toBe(56);
	}
	await expect(page.getByTestId('q-coach-figure')).toContainText('60');
	await expect(page.getByTestId('coach-bars')).toBeVisible();
	await expectTargets(page);
	await expectTextSizes(page);

	// progression: the answer comes before the chart, in the DOM
	await page.getByTestId('q-progress').tap();
	await expect(page).toHaveURL(/\/progres\/detail\?q=progression$/);
	await expect(page.getByTestId('progress-chart')).toBeVisible();
	const answerFirst = await page.evaluate(() => {
		const a = document.querySelector('[data-testid="q-progress-answer"]')!;
		const c = document.querySelector('[data-testid="progress-chart"]')!;
		return !!(a.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
	});
	expect(answerFirst).toBe(true);
	await page.getByTestId('pill-goblet-squat').tap();
	await expect(page.getByTestId('q-progress-answer')).toContainText('force estimée');
	await expect(page.getByTestId('chart-band')).toBeVisible();
	// the detailed view marks every record, not only the best point
	expect(await page.getByTestId('chart-record').count()).toBe(3);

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

	await page.getByTestId('progress-chart-toggle').tap();
	await expect(page.getByTestId('progress-chart-table')).toBeVisible();
	expect(await page.locator('[data-testid="progress-chart-table"] tbody tr').count()).toBe(8);
	await page.getByTestId('progress-chart-toggle').tap();
	await expect(page.getByTestId('progress-chart')).toBeVisible();
	await expectTargets(page);
	await expectTextSizes(page);

	await page.getByTestId('back').tap();
	await expect(page).toHaveURL(/\/progres$/);
	await page.getByTestId('q-regular').tap();
	await expect(page.getByTestId('weeks-detail')).toBeVisible();
	await page.getByTestId('back').tap();
	await page.getByTestId('q-coach').tap();
	await expect(page.getByTestId('q-coach-answer')).toContainText('60');
	await expect(page.getByTestId('coach-bars')).toBeVisible();
	await expect(page.getByTestId('recent-suggestion')).toHaveCount(5);
	await page.getByTestId('back').tap();
	await page.getByTestId('q-balance').tap();
	await expect(page.getByTestId('balance-grid')).toBeVisible();
	await page.getByTestId('balance-chest').tap();
	await expect(page.getByTestId('balance-exercises')).toContainText('Pompes');

	await expectTargets(page);
	await expectTextSizes(page);
	expect(errors).toEqual([]);
});

test('Progrès en thème clair : graphique visible', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await seed(page, seedEvents(), '/progres/detail?q=progression');
	await expect(page.getByTestId('progress-chart')).toBeVisible();
	await expectTextSizes(page);
});

test('Historique : calendrier, détail du jour, correction (SetCorrected), suppression annulable', async ({
	page
}) => {
	const errors = watch(page);
	await seed(page, seedEvents(), '/historique');
	const days = page.locator('[data-testid="cal-day"]:not([data-state="none"])');
	await expect(page.getByTestId('calendar')).toBeVisible();
	// 16 sessions on 16 days, over the months shown
	let total = 0;
	for (let i = 0; i < 4; i++) {
		total += await days.count();
		await page.getByTestId('cal-prev').tap();
	}
	expect(total).toBe(16);
	await page.goto('/historique');
	await expect(page.getByTestId('calendar')).toBeVisible();
	const inMonth = await days.count();
	expect(inMonth).toBeGreaterThan(0);
	// the most recent session is open below the grid
	await expect(page.getByTestId('session-detail')).toBeVisible();
	await expect(page.getByTestId('session-records').first()).toBeVisible();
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
	await expect(days).toHaveCount(inMonth - 1);
	await expect(page.getByTestId('day-empty')).toBeVisible();
	await page.getByTestId('toast-undo').tap();
	await expect(days).toHaveCount(inMonth);
	await expect(page.getByTestId('session-detail')).toBeVisible();
	expect((await readEvents(page)).filter((e) => e.type === 'SetUndone')).toHaveLength(0);

	// delete for good: sets undone once the 5 s window closes
	await page.getByTestId('delete-session').tap();
	await expect(days).toHaveCount(inMonth - 1);
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'SetUndone').length, {
			timeout: 10_000
		})
		.toBeGreaterThan(0);
	await expect(days).toHaveCount(inMonth - 1);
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
	for (const m of await page.locator('[data-testid="library-row"] .lr-sub').allTextContents())
		expect(m).toContain('Cuisses');
	await page.getByTestId('search').fill('gobelet');
	await expect(page.getByTestId('library-row')).toHaveCount(1);
	await expectTargets(page);
	await expectTextSizes(page);
	await page.getByTestId('search').fill('zzzz');
	await expect(page.getByTestId('library-empty')).toBeVisible();
	await page.getByTestId('clear-filters').tap();
	await expect(page.getByTestId('search')).toHaveValue('');
	await expect(feasible).toHaveAttribute('aria-checked', 'false');
	expect(await count()).toBeGreaterThan(withFilter);
	await feasible.tap();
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
	// no value overflows its column at 360 px
	const overflow = await page
		.getByTestId('facts')
		.evaluate((el) =>
			[...el.children].flatMap((col) =>
				[...col.children]
					.filter((c) => c.scrollWidth > col.clientWidth + 1)
					.map((c) => c.textContent)
			)
		);
	expect(overflow).toEqual([]);
	expect(await page.getByTestId('recent-row').count()).toBe(5);
	// curve of the best set, every record as a diamond
	await expect(page.getByTestId('exercise-chart')).toBeVisible();
	await expect(page.getByTestId('chart-record')).toHaveCount(3);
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
