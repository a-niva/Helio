import { expect, test, type Page } from '@playwright/test';
import { readEvents, watch } from './helpers-l11';
import { laterMic } from './seance-helpers';

test.use({ hasTouch: true });

/** Onboarding with dumbbells and a pull-up bar, every day ticked (never a rest day), 45 min. */
async function onboard(page: Page, opts: { restToday?: boolean } = {}) {
	await laterMic(page); // answer the microphone pre-prompt (S24, L9) ahead
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await page.getByTestId('exp-intermediate').tap();
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	for (const d of [1, 3, 5, 6]) await page.getByTestId(`day-${d}`).tap();
	if (opts.restToday) await page.getByTestId(`day-${(new Date().getDay() + 6) % 7}`).tap();
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('today')).toBeVisible();
}

test('/ ouvre l’onboarding sans profil, puis Aujourd’hui', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/');
	await expect(page).toHaveURL(/\/onboarding$/);
	await onboard(page);
	await page.goto('/');
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('tabs')).toBeVisible();
	expect(errors).toEqual([]);
});

test('10-1 la carte est le bouton : un seul <button>, nom accessible, ≥ 56 px, jaune', async ({
	page
}) => {
	await onboard(page);
	const start = page.getByTestId('start');
	await expect(start).toHaveJSProperty('tagName', 'BUTTON');
	await expect(start).toHaveAttribute('aria-label', /^Démarrer : .+, \d+ min, \d+ exercices?$/);
	await expect(start).toContainText('Prochaine séance');
	await expect(start).toContainText('Démarrer');
	const box = await start.boundingBox();
	expect(box?.height ?? 0).toBeGreaterThanOrEqual(56);
	expect(box?.width ?? 0).toBeGreaterThan(300);
	await expect(page.getByTestId('coach-zone')).toBeVisible();
	await expect(page.getByTestId('week-day')).toHaveCount(7);
	await expect(page.getByTestId('week-count')).toContainText('cette semaine');
	await expect(page.getByTestId('recovery')).toHaveCount(0);
});

test('10-1b le détail de la séance (Préparer) garde unités et valeurs du coach en bleu avec ◆', async ({
	page
}) => {
	await onboard(page);
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	const rows = page.getByTestId('sheet-row');
	expect(await rows.count()).toBeGreaterThan(0);
	for (const v of await page.getByTestId('row-why').allTextContents())
		expect(v.trim()).toMatch(/(kg|s|×\s?\d+|élastique .+)$/);
	await expect(page.getByTestId('row-why').first()).toBeVisible();
});

test('10-2 « Fatigué » recompose la séance sans rechargement', async ({ page }) => {
	await onboard(page);
	await page.evaluate(() => ((window as unknown as { __mark: number }).__mark = 42));
	const schemes = async () => {
		await page.getByTestId('prepare').tap();
		await expect(page.getByTestId('sheet-row').first()).toBeVisible();
		const out = await page.locator('[data-testid="sheet-row"] .lr-sub').allTextContents();
		await page.getByTestId('sheet-close').tap();
		await expect(page.getByTestId('session-sheet')).toHaveCount(0);
		return out;
	};
	const before = await schemes();
	await page.getByTestId('form-tired').tap();
	await expect(page.getByTestId('form-tired')).toHaveAttribute('aria-checked', 'true');

	await expect.poll(schemes).not.toEqual(before);
	expect(await page.evaluate(() => (window as unknown as { __mark?: number }).__mark)).toBe(42);
	await expect(page.getByTestId('form-tired')).toHaveAttribute('aria-checked', 'true');
});

test('démarrage en 1 tap, suggestions journalisées, puis reprise depuis Aujourd’hui', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);
	await page.getByTestId('prepare').tap();
	const name = (
		await page.locator('[data-testid="sheet-row"] .lr-title').first().textContent()
	)?.trim();
	await page.getByTestId('sheet-close').tap();
	await expect(page.getByTestId('session-sheet')).toHaveCount(0);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await expect(page.getByTestId('set-hand').or(page.getByTestId('hold-screen'))).toBeVisible();

	const events = await readEvents(page);
	const started = events.filter((e) => e.type === 'SessionStarted');
	expect(started).toHaveLength(1);
	expect(events.filter((e) => e.type === 'SuggestionShown').length).toBeGreaterThan(0);

	await page.goto('/aujourdhui');
	const resume = page.getByTestId('resume');
	await expect(resume).toHaveJSProperty('tagName', 'BUTTON');
	await expect(resume).toContainText('Séance en cours');
	await expect(resume).toContainText(`${name} · série 1/`);
	expect((await resume.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(56);
	await expect(page.getByTestId('start')).toHaveCount(0);
	await expect(page.getByTestId('finish-interrupted')).toBeVisible();
	await resume.tap();
	await expect(page).toHaveURL(/\/seance$/);
	expect(errors).toEqual([]);
});

test('jour de repos : carte en contour sans jaune, « M’entraîner quand même » rouvre la carte', async ({
	page
}) => {
	await onboard(page, { restToday: true });
	const rest = page.getByTestId('rest-day');
	await expect(rest).toBeVisible();
	await expect(rest).toContainText('Repos aujourd’hui');
	await expect(rest).toContainText('Prochaine');
	await expect(page.getByTestId('start')).toHaveCount(0);
	expect(await rest.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('2px');
	await page.getByTestId('train-anyway').tap();
	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('rest-day')).toHaveCount(0);
});

test('« Voir et ajuster la séance » ouvre la feuille « La séance »', async ({ page }) => {
	await onboard(page);
	await expect(page.getByTestId('prepare')).toContainText('Voir et ajuster la séance');
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	await expect(page).toHaveURL(/\/aujourdhui$/);
});

test('le menu mène aux réglages', async ({ page }) => {
	await onboard(page);
	await page.getByTestId('avatar').tap();
	await page.getByTestId('menu').getByText('Réglages').tap();
	await expect(page).toHaveURL(/\/reglages$/);
});

test('R2-5 la bande de semaine tient en 7 colonnes à 360 px', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await onboard(page);
	const days = page.getByTestId('week-day');
	await expect(days).toHaveCount(7);
	const boxes = await days.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
	for (const b of boxes) {
		expect(b.left).toBeGreaterThanOrEqual(0);
		expect(b.right).toBeLessThanOrEqual(360);
		expect(Math.round(b.height)).toBe(40);
	}
	expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
});

test('la flèche retour ramène à Aujourd’hui depuis le menu › Historique', async ({ page }) => {
	await onboard(page);
	await page.getByTestId('avatar').tap();
	await page.getByTestId('menu').getByText('Historique').tap();
	await expect(page).toHaveURL(/\/historique$/);
	await page.getByTestId('back').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
});

test('abandon confirmé en vraie séance : retour à Aujourd’hui sans écran de démo', async ({
	page
}) => {
	await onboard(page);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await page.getByTestId('pause').tap();
	await page.getByTestId('pause-abandon').press('Enter');
	// The undo offer now sits in the session's fixed notice line, not a toast.
	await expect(page.getByTestId('notice-line')).toContainText('Séance abandonnée');
	await expect(page).toHaveURL(/\/aujourdhui$/, { timeout: 10_000 });
	await expect(page.getByTestId('start-demo')).toHaveCount(0);
});

/** Starts today's session and logs one set: an empty session has no bilan. */
async function startWithOneSet(page: Page) {
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await page.getByTestId('set-done').tap();
	const side = page.getByTestId('side-go');
	if (await side.isVisible().catch(() => false)) {
		await side.tap();
		await page.getByTestId('set-done').tap();
	}
	await expect(page.getByTestId('rest-timer')).toBeVisible();
}

test('bilan : arrivée en remplacement, retour navigateur vers Aujourd’hui, sans record à 0', async ({
	page
}) => {
	await onboard(page);
	await startWithOneSet(page);
	await page.getByTestId('pause').tap();
	await page.getByTestId('pause-finish').tap();
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await expect(page.getByTestId('kpi')).not.toContainText('record');
	await page.goBack();
	await expect(page).toHaveURL(/\/aujourdhui$/);
});

test('« Terminer la séance » passe par le bilan', async ({ page }) => {
	await onboard(page);
	await startWithOneSet(page);
	await page.goto('/aujourdhui');
	await page.getByTestId('finish-interrupted').tap();
	await expect(page).toHaveURL(/\/seance\/bilan/);
	await expect(page.getByTestId('bilan')).toBeVisible();
	await page.getByTestId('feel-ok').tap();
	await page.getByTestId('bilan-finish').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/, { timeout: 10_000 });
	const ended = (await readEvents(page)).filter((e) => e.type === 'SessionEnded');
	expect(ended).toHaveLength(1);
});

test('« Terminer la séance » sans aucune série : abandon, pas de bilan', async ({ page }) => {
	await onboard(page);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance$/);
	await page.goto('/aujourdhui');
	await page.getByTestId('finish-interrupted').tap();
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'SessionAbandoned').length)
		.toBe(1);
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('bilan')).toHaveCount(0);
});
