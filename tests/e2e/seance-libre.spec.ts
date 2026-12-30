import { expect, test, type Page } from '@playwright/test';
import { EXERCISES, exerciseById } from '../../src/lib/catalog/exercises';
import { readEvents, watch } from './helpers-l11';
import { done, laterMic, skip } from './seance-helpers';

test.use({ hasTouch: true });

// A fixed Monday morning: deterministic « Aujourd’hui » (training day unless restToday).
test.beforeEach(async ({ page }) => {
	await page.clock.setFixedTime(new Date('2026-12-14T10:00:00'));
});

/** Onboarding with dumbbells and a pull-up bar, every day ticked (Monday off with restToday). */
async function onboard(page: Page, opts: { restToday?: boolean } = {}) {
	await laterMic(page);
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await page.getByTestId('exp-intermediate').tap();
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	for (const d of [1, 3, 5, 6]) await page.getByTestId(`day-${d}`).tap();
	if (opts.restToday) await page.getByTestId('day-0').tap();
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('today')).toBeVisible();
}

async function startFree(page: Page) {
	await page.goto('/aujourdhui');
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	await page.getByTestId('free-session').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await expect(page.getByTestId('pick-row').first()).toBeVisible();
}

const rows = (page: Page, zone?: string) =>
	(zone ? page.getByTestId(zone) : page.getByTestId('exercise-picker')).getByTestId('pick-row');

const rowId = async (row: ReturnType<typeof rows>) => (await row.getAttribute('data-exercise-id'))!;
const rowName = async (row: ReturnType<typeof rows>) =>
	((await row.locator('.xp-name').textContent()) ?? '').trim();

/** First row whose exercise is a plain reps exercise (the test never relies on a hold screen). */
async function repsRow(page: Page, zone?: string) {
	const all = rows(page, zone);
	const ids = await all.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise-id')));
	const i = ids.findIndex((id) => id && exerciseById(id)?.mode !== 'isometric');
	expect(i, 'a non-isometric row is offered').toBeGreaterThanOrEqual(0);
	return all.nth(i);
}

async function pickFirst(page: Page, zone?: string) {
	const row = await repsRow(page, zone);
	const id = await rowId(row);
	const name = await rowName(row);
	await row.tap();
	return { id, name };
}

/** Opens family chips until a plain reps exercise accepted by `ok` shows, then picks it. */
async function pickFromFamily(page: Page, ok: (name: string) => boolean) {
	for (const fam of ['arms', 'core', 'push', 'row', 'squat', 'hinge', 'lunge', 'pullup']) {
		await page.getByTestId(`pick-family-${fam}`).tap();
		const list = page.getByTestId('pick-family-rows').getByTestId('pick-row');
		await expect(list.first().or(page.getByTestId('pick-family-empty'))).toBeVisible();
		const found = await list.evaluateAll((els) =>
			els.map((e) => ({
				id: e.getAttribute('data-exercise-id'),
				name: e.querySelector('.xp-name')?.textContent?.trim() ?? ''
			}))
		);
		const i = found.findIndex(
			(f) => ok(f.name) && f.id && exerciseById(f.id)?.mode !== 'isometric'
		);
		if (i >= 0) {
			await list.nth(i).tap();
			return { id: found[i].id!, name: found[i].name };
		}
	}
	throw new Error('no acceptable exercise in any family');
}

async function validateSet(page: Page) {
	// the first set of a picked exercise waits for « Commencer »
	const start = page.getByTestId('set-start');
	await expect(start.or(done(page))).toBeVisible();
	if (await start.isVisible()) await start.click();
	await done(page).click();
	const side = page.getByTestId('side-go');
	if (await side.isVisible().catch(() => false)) {
		await side.click();
		await done(page).click();
	}
	await expect(page.getByTestId('rest-timer')).toBeVisible();
}

const heading = (page: Page) => page.locator('h1').first();

test('A1 la feuille « La séance » démarre une séance libre : plan vide, titre « Par quoi commences-tu ? »', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await expect(page.getByTestId('pick-title')).toHaveText('Par quoi commences-tu ?');
	await expect(page.getByTestId('pick-proposed')).toBeVisible();
	await expect(page.getByTestId('pick-cancel')).toBeVisible();
	const started = (await readEvents(page)).filter((e) => e.type === 'SessionStarted');
	expect(started).toHaveLength(1);
	const plan = started[0].payload.plan as { name: string; blocks: unknown[] };
	expect(plan.blocks).toHaveLength(0);
	expect(plan.name).toBe('Séance libre');
	expect(errors).toEqual([]);
});

test('A1 jour de repos : le lien « Séance libre » démarre en 1 tap', async ({ page }) => {
	await onboard(page, { restToday: true });
	await expect(page.getByTestId('rest-day')).toBeVisible();
	await page.getByTestId('free-session-rest').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await expect(page.getByTestId('pick-title')).toHaveText('Par quoi commences-tu ?');
});

test('A1 raccourci PWA ?libre=1 : séance libre, puis retour à la séance en cours', async ({
	page
}) => {
	await onboard(page);
	await page.goto('/aujourdhui?libre=1');
	await expect(page).toHaveURL(/\/seance/);
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await page.goto('/aujourdhui?libre=1');
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	const started = (await readEvents(page)).filter((e) => e.type === 'SessionStarted');
	expect(started).toHaveLength(1);
});

test('A2 « Proposé » : 1 tap lance l’exercice choisi sur l’écran de série', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await expect(rows(page, 'pick-proposed').first()).toBeVisible();
	const { id, name } = await pickFirst(page, 'pick-proposed');
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(heading(page)).toHaveText(name);
	const added = (await readEvents(page)).filter((e) => e.type === 'BlockAdded');
	expect(added).toHaveLength(1);
	expect(JSON.stringify(added[0].payload)).toContain(`"exerciseId":"${id}"`);
	expect(errors).toEqual([]);
});

test('A3 + A5 exercice choisi : séries sans total, jamais le bilan tout seul ; Terminer → bilan', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await expect(page.getByTestId('set-hand')).toBeVisible();
	const meta = page.locator('.sih-meta');
	await expect(page.getByTestId('set-start')).toBeVisible();
	await expect(done(page)).toHaveCount(0);
	for (let n = 1; n <= 5; n++) {
		await expect(meta).toContainText(`Série ${n} ·`);
		await expect(meta).not.toContainText(`Série ${n}/`);
		await expect(page.getByTestId('open-next')).toBeVisible();
		await expect(page.getByTestId('open-finish')).toBeVisible();
		await validateSet(page);
		// a new set is always waiting: no « Exercice suivant ? » and no bilan by itself
		await expect(page.getByTestId('rest-next')).toContainText(`série ${n + 1}`);
		await expect(page.getByTestId('rest-next-free')).toHaveCount(0);
		await expect(page.getByTestId('open-next')).toBeVisible();
		await expect(page.getByTestId('open-finish')).toBeVisible();
		await expect(page).not.toHaveURL(/bilan/);
		await skip(page).click();
		// only the very first set is prepared; the next ones open on the big counter
		await page.getByTestId('hand-mode').tap();
		await expect(page.getByTestId('set-start')).toHaveCount(0);
	}

	await page.getByTestId('open-finish').tap();
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('bilan')).toContainText('Séance libre');
	expect(errors).toEqual([]);
});

test('A3 bis « Passer l’exercice » : « Exercice suivant ? », Terminer → bilan', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await validateSet(page);
	await skip(page).click();
	await page.getByTestId('hand-mode').tap();
	await page.getByTestId('more').tap();
	await page.getByTestId('skip-exercise').tap();
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await expect(page.getByTestId('pick-title')).toHaveText('Exercice suivant ?');
	await expect(page).not.toHaveURL(/bilan/);
	await expect(page.getByTestId('pick-cancel')).toHaveCount(0);

	await page.getByTestId('pick-finish').tap();
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('bilan')).toContainText('Séance libre');
	expect(errors).toEqual([]);
});

test('A4 « Autre exercice » pendant le repos : la transition montre l’exercice choisi, les récents passent avant « Proposé »', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await validateSet(page);

	await page.getByTestId('open-next').tap();
	await expect(page.getByTestId('exercise-picker')).toBeVisible();
	await expect(page.getByTestId('pick-search-input')).toBeVisible();
	await expect(rows(page, 'pick-proposed').first()).toBeVisible();
	const recent = page.getByTestId('pick-recent');
	if (await recent.count()) {
		const r = (await recent.boundingBox())!;
		const q = (await page.getByTestId('pick-proposed').boundingBox())!;
		expect(r.y).toBeLessThan(q.y);
	}
	const row = await repsRow(page, 'pick-proposed');
	const name = await rowName(row);
	await row.tap();

	await expect(page.getByTestId('exercise-picker')).toHaveCount(0);
	await expect(page.getByTestId('transition-screen')).toBeVisible();
	await expect(page.getByTestId('next-name')).toContainText(name);
	await expect(page.getByTestId('rest-timer')).toBeVisible();

	await skip(page).click();
	await expect(page.getByTestId('posed-context')).toContainText(name);
	expect(name).not.toBe('');
	expect(errors).toEqual([]);
});

test('A5 annuler une séance libre vide : séance abandonnée, rien dans l’historique', async ({
	page
}) => {
	await onboard(page);
	await startFree(page);
	await page.getByTestId('pick-cancel').tap();
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'SessionAbandoned').length)
		.toBe(1);
	await page.goto('/aujourdhui');
	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('resume')).toHaveCount(0);
	await page.goto('/historique');
	await expect(page.getByTestId('history-empty')).toBeVisible();
	expect((await readEvents(page)).filter((e) => e.type === 'SessionStarted')).toHaveLength(1);
	expect((await readEvents(page)).filter((e) => e.type === 'SessionAbandoned')).toHaveLength(1);
});

test('A6 rechargement sur l’écran de choix : carte « Séance libre », reprise sur le choix', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await validateSet(page);
	await skip(page).click();
	await page.getByTestId('hand-mode').tap();
	await page.getByTestId('more').tap();
	await page.getByTestId('skip-exercise').tap();
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await page.reload();
	await page.goto('/aujourdhui');
	const resume = page.getByTestId('resume');
	await expect(resume).toBeVisible();
	await expect(resume).toContainText('Exercice suivant ?');
	await resume.tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('pick-screen')).toBeVisible();
	await expect(page.getByTestId('pick-title')).toHaveText('Exercice suivant ?');
	expect(errors).toEqual([]);
});

test('A6 sans aucune série : pas de carte « en cours », « Démarrer » reste là', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.goto('/aujourdhui');
	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('resume')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('A6 « Terminer » sans série : la séance est abandonnée, sans bilan', async ({ page }) => {
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await page.getByTestId('open-finish').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('start')).toBeVisible();
	const events = await readEvents(page);
	expect(events.filter((e) => e.type === 'SessionAbandoned')).toHaveLength(1);
	expect(events.filter((e) => e.type === 'SessionEnded')).toHaveLength(0);
});

test('« Démarrer » après des séries libres : la séance prévue reste à faire, pas de bilan', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await validateSet(page);
	await skip(page).click();
	await page.getByTestId('hand-mode').tap();
	await page.getByTestId('open-finish').tap();
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await page.getByTestId('bilan-finish').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/, { timeout: 10_000 });
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();
	await expect(page).not.toHaveURL(/bilan/);
	expect(errors).toEqual([]);
});

test('A7 « + Exercice » dans une séance proposée : inséré juste après l’exercice en cours', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await page.goto('/aujourdhui');
	await page.getByTestId('start').tap();
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();

	const openPlan = async () => {
		// after a pick the pause sheet is still open behind the plan sheet
		if (!(await page.getByTestId('pause-plan').isVisible()))
			await page.getByTestId('pause').click();
		await page.getByTestId('pause-plan').click();
		await expect(page.getByTestId('plan-sheet')).toBeVisible();
	};
	const planNames = async () =>
		(await page.getByTestId('plan-row').allInnerTexts()).map((t) => t.split('\n')[0].trim());

	await openPlan();
	const before = await planNames();
	expect(before.length).toBeGreaterThan(1);
	await expect(page.getByTestId('plan-open-end')).toHaveCount(0); // proposed session: no ghost line
	await page.getByTestId('plan-add-exercise').tap();
	await expect(page.getByTestId('exercise-picker')).toBeVisible();
	await expect(page.getByTestId('pick-title')).toHaveText('Ajouter un exercice');
	const { name: added } = await pickFromFamily(page, (n) => !before.includes(n));
	await expect(page.getByTestId('exercise-picker')).toHaveCount(0);

	await openPlan();
	const after = await planNames();
	expect(after).toHaveLength(before.length + 1);
	// the current exercise is the first row listed (no exercise done yet): the new one follows it
	expect(after[0]).toBe(before[0]);
	expect(after[1]).toBe(added);
	expect(after.slice(2)).toEqual(before.slice(1));
	expect(errors).toEqual([]);
});

test('A8 « Autre exercice » remplace l’exercice en cours', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await page.goto('/aujourdhui');
	await page.getByTestId('start').tap();
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();
	const before = ((await heading(page).textContent()) ?? '').trim();

	await page.getByTestId('more').tap();
	await page.getByTestId('replace').tap();
	await expect(page).toHaveURL(/\/seance\/remplacer$/);
	await expect(page.getByTestId('alt-row').first()).toBeVisible();
	await page.getByTestId('swap-other').tap();
	await expect(page.getByTestId('exercise-picker')).toBeVisible();
	await expect(page.getByTestId('pick-title')).toHaveText('Remplacer par…');
	await expect(page.getByTestId('pick-proposed')).toHaveCount(0);
	// replacing shows the alternatives first: the search stays behind its button
	await expect(page.getByTestId('pick-search-input')).toHaveCount(0);
	await expect(page.getByTestId('pick-search')).toBeVisible();
	const { name } = await pickFromFamily(page, (n) => n !== before);
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(heading(page)).toHaveText(name);
	expect(name).not.toBe(before);
	const events = await readEvents(page);
	expect(events.filter((e) => e.type === 'ExerciseSwapped')).toHaveLength(1);
	expect(errors).toEqual([]);
});

test('A10 aucun --action dans l’écran de choix, lignes ≥ 56 px, pas de débordement à 360 px', async ({
	page
}) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await onboard(page);
	await startFree(page);
	await page.getByTestId('pick-family-push').tap();
	await expect(
		page
			.getByTestId('pick-family-rows')
			.getByTestId('pick-row')
			.first()
			.or(page.getByTestId('pick-family-empty'))
	).toBeVisible();

	const offenders = await page.evaluate(() => {
		const probe = document.createElement('div');
		probe.style.background = 'var(--action)';
		document.body.append(probe);
		const action = getComputedStyle(probe).backgroundColor;
		probe.remove();
		const token = getComputedStyle(document.documentElement).getPropertyValue('--action').trim();
		const root = document.querySelector('[data-testid="pick-screen"]')!;
		const hits = [root, ...root.querySelectorAll('*')]
			.filter((el) => getComputedStyle(el).backgroundColor === action)
			.map((el) => el.tagName + '.' + el.className);
		return { token, action, hits };
	});
	expect(offenders.token).not.toBe('');
	expect(offenders.hits).toEqual([]);

	const heights = await page
		.getByTestId('pick-row')
		.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
	expect(heights.length).toBeGreaterThan(0);
	for (const h of heights) expect(h).toBeGreaterThanOrEqual(56);

	const widths = await page.evaluate(() => {
		const root = document.querySelector('[data-testid="pick-screen"]')!;
		return {
			doc: document.documentElement.scrollWidth,
			view: window.innerWidth,
			root: root.scrollWidth,
			rootClient: root.clientWidth
		};
	});
	expect(widths.doc).toBeLessThanOrEqual(widths.view);
	expect(widths.root).toBeLessThanOrEqual(widths.rootClient);
});

test('familles : une pastille déplie la liste, la retoucher la replie', async ({ page }) => {
	await onboard(page);
	await startFree(page);
	await expect(page.getByTestId('pick-family-rows')).toHaveCount(0);
	const chip = page.getByTestId('pick-family-push');
	await chip.tap();
	await expect(page.getByTestId('pick-family-rows')).toBeVisible();
	await expect(chip).toHaveAttribute('aria-checked', 'true');
	// one family at a time
	await page.getByTestId('pick-family-squat').tap();
	await expect(chip).toHaveAttribute('aria-checked', 'false');
	await expect(page.getByTestId('pick-family-squat')).toHaveAttribute('aria-checked', 'true');
	await page.getByTestId('pick-family-squat').tap();
	await expect(page.getByTestId('pick-family-rows')).toHaveCount(0);

	// a family row starts the exercise
	await page.getByTestId('pick-family-push').tap();
	const list = page.getByTestId('pick-family-rows');
	await expect(list).toBeVisible();
	const ids = await list
		.getByTestId('pick-row')
		.evaluateAll((els) => els.map((e) => e.getAttribute('data-exercise-id')));
	const i = ids.findIndex((id) => id && exerciseById(id)?.mode !== 'isometric');
	expect(i).toBeGreaterThanOrEqual(0);
	const row = list.getByTestId('pick-row').nth(i);
	const name = await rowName(row);
	await row.tap();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(heading(page)).toHaveText(name);
});

test('recherche : saisir un nom, choisir le résultat ; aucun résultat', async ({ page }) => {
	await onboard(page);
	await startFree(page);
	const target = await repsRow(page, 'pick-proposed');
	const id = await rowId(target);
	const name = await rowName(target);

	// choosing = typing its name: the field is open from the start, with no button to open it
	const input = page.getByTestId('pick-search-input');
	await expect(input).toBeVisible();
	await expect(input).toBeFocused();
	await expect(page.getByTestId('pick-search')).toHaveCount(0);
	await input.fill('zzzzqq');
	await expect(page.getByTestId('pick-search-empty')).toBeVisible();
	await expect(page.getByTestId('pick-proposed')).toHaveCount(0);

	await input.fill(name);
	const found = page.getByTestId('pick-found');
	await expect(found).toBeVisible();
	const hit = found.locator(`[data-exercise-id="${id}"]`);
	await expect(hit).toBeVisible();
	await hit.tap();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(heading(page)).toHaveText(name);
});

test('« Faire maintenant » sur une fiche exercice : séance libre ouverte sur cet exercice', async ({
	page
}) => {
	await onboard(page);
	const ex = EXERCISES.find((e) => e.mode === 'bodyweight_reps' && e.requires.length === 0);
	expect(ex).toBeTruthy();
	await page.goto(`/exercice?id=${ex!.id}`);
	await page.getByTestId('do-now').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(heading(page)).toHaveText(ex!.name);
	const started = (await readEvents(page)).filter((e) => e.type === 'SessionStarted');
	expect((started[0].payload.plan as { blocks: unknown[] }).blocks).toHaveLength(0);
});

test('A6 la carte « Séance en cours » d’une séance libre porte le titre « Séance libre »', async ({
	page
}) => {
	await onboard(page);
	await startFree(page);
	await pickFirst(page, 'pick-proposed');
	await validateSet(page);
	await page.goto('/aujourdhui');
	await expect(page.getByTestId('resume')).toBeVisible();
	await expect(page.getByTestId('session-name')).toHaveText('Séance libre');
});

test('A5 « Annuler la séance » ramène à Aujourd’hui', async ({ page }) => {
	await onboard(page);
	await startFree(page);
	await page.getByTestId('pick-cancel').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('start')).toBeVisible();
	await page.goto('/historique');
	await expect(page.getByTestId('history-empty')).toBeVisible();
});

test('S27 « Proposé » ne contient pas d’exercice déjà au plan de la séance', async ({ page }) => {
	await onboard(page);
	await page.goto('/aujourdhui');
	await page.getByTestId('start').tap();
	await expect(
		page.getByTestId('set-hand').or(page.getByTestId('hold-screen')).first()
	).toBeVisible();
	await page.getByTestId('pause').click();
	await page.getByTestId('pause-plan').click();
	const plan = (await page.getByTestId('plan-row').allInnerTexts()).map((t) =>
		t.split('\n')[0].trim()
	);
	await page.getByTestId('plan-add-exercise').tap();
	const proposed = await rows(page, 'pick-proposed').evaluateAll((els) =>
		els.map((e) => e.querySelector('.xp-name')?.textContent?.trim() ?? '')
	);
	expect(proposed.length).toBeGreaterThan(0);
	for (const n of proposed) expect(plan).not.toContain(n);
});
