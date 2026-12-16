import { expect, test, type Page } from '@playwright/test';
import { LEXICON_RULES } from '../../src/lib/ui/strings.fr';
import { expectTextSizes, readEvents, seed, seedEvents, watch } from './helpers-l12';
import { laterMic } from './seance-helpers';

const DAY = 86_400_000;
const FORBIDDEN = LEXICON_RULES.forbidden.filter((w) => w !== '!');

/** The seeded journal, moved back so that its last set is `days` days before `now`. */
function absent(now: number, days: number) {
	const events = seedEvents(now);
	const last = Math.max(...events.filter((e) => e.type === 'SetLogged').map((e) => e.at));
	const shift = now - days * DAY - last;
	return events.map((e) => ({ ...e, at: e.at + shift }));
}

/** Two sessions a week in the seeded journal: set that as the weekly goal. */
const goalTwo = (now: number) => ({
	id: 'goal-2',
	at: now - 59 * DAY,
	v: 1 as const,
	type: 'SettingChanged',
	payload: { key: 'engagement.weeklyGoal', value: 2 }
});

async function noForbiddenWord(page: Page) {
	const text = (await page.locator('body').innerText()).toLowerCase();
	for (const w of FORBIDDEN) expect(text.includes(w.toLowerCase()), `"${w}"`).toBe(false);
	expect(text.includes('!')).toBe(false);
}

test('14-2 12 jours sans séance : S21, charges à environ 90 % avec unités', async ({ page }) => {
	const errors = watch(page);
	await laterMic(page);
	const now = Date.now();
	await seed(page, absent(now, 12), '/aujourdhui');
	await expect(page).toHaveURL(/\/reprise$/);
	await expect(page.getByTestId('reprise-title')).toHaveText('Content de te revoir.');
	await expect(page.getByTestId('reprise-body')).toContainText('90');
	await expect(page.getByTestId('reprise-label')).toContainText('Séance de reprise');

	const rows = page.getByTestId('reprise-list').getByTestId('exercise-row');
	expect(await rows.count()).toBeGreaterThan(0);
	for (const v of await rows.locator('.val').allTextContents())
		expect(v.trim()).toMatch(/(kg|s|×\s?\d+|élastique .+)$/);
	// Last logged loads: 20 kg goblet squat, 13 push-ups. The return session stays at or under them.
	const squat = rows.filter({ hasText: /goblet/i }).locator('.val');
	if (await squat.count()) {
		const kg = parseFloat((await squat.first().innerText()).replace(',', '.'));
		expect(kg).toBeLessThanOrEqual(20);
		expect(kg).toBeGreaterThanOrEqual(16);
	}
	await expectTextSizes(page);
	await noForbiddenWord(page);
	expect(errors).toEqual([]);
});

test('S21 est montrée une fois par retour ; « Reprendre là où j’en étais » revient à S02', async ({
	page
}) => {
	await laterMic(page);
	await seed(page, absent(Date.now(), 12), '/aujourdhui');
	await expect(page).toHaveURL(/\/reprise$/);
	await page.getByTestId('reprise-back').click();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await page.reload();
	await expect(page.getByTestId('today')).toBeVisible();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await noForbiddenWord(page);
});

test('« On y va » démarre la séance de reprise', async ({ page }) => {
	await laterMic(page);
	await seed(page, absent(Date.now(), 12), '/aujourdhui');
	await expect(page).toHaveURL(/\/reprise$/);
	await page.getByTestId('reprise-go').click();
	await expect(page).toHaveURL(/\/seance$/);
	const events = await readEvents(page);
	expect(events.filter((e) => e.type === 'SessionStarted').length).toBeGreaterThan(8 * 2);
});

test('pas de S21 avant 10 jours sans série', async ({ page }) => {
	await laterMic(page);
	await seed(page, absent(Date.now(), 6), '/aujourdhui');
	await expect(page.getByTestId('today')).toBeVisible();
	await expect(page).toHaveURL(/\/aujourdhui$/);
});

test('14-3 le lundi, la carte récap est en tête de S02, avec le rythme en semaines', async ({
	page
}) => {
	await laterMic(page);
	const monday = new Date(2026, 11, 14, 18, 0).getTime();
	await page.clock.setFixedTime(monday);
	await seed(page, [...seedEvents(monday), goalTwo(monday)], '/aujourdhui');
	const recap = page.getByTestId('recap');
	await expect(recap).toBeVisible();
	await expect(page.getByTestId('recap-text')).toContainText('2 séances');
	await expect(page.getByTestId('recap-text')).toContainText('record');
	// The card comes before the proposed session.
	const [r, s] = await Promise.all([
		recap.boundingBox(),
		page.getByTestId('session-card').boundingBox()
	]);
	expect(r!.y).toBeLessThan(s!.y);
	await expect(page.getByTestId('rhythm-weeks')).toContainText('semaine');
	await expectTextSizes(page);
	await noForbiddenWord(page);
});

test('pas de carte récap un autre jour que le lundi', async ({ page }) => {
	await laterMic(page);
	const tuesday = new Date(2026, 11, 15, 18, 0).getTime();
	await page.clock.setFixedTime(tuesday);
	await seed(page, seedEvents(tuesday), '/aujourdhui');
	await expect(page.getByTestId('today')).toBeVisible();
	await expect(page.getByTestId('recap')).toHaveCount(0);
});

test('S21 n’est marquée vue qu’au clic sur un bouton, pas à l’affichage', async ({ page }) => {
	await laterMic(page);
	await seed(page, absent(Date.now(), 12), '/aujourdhui');
	await expect(page).toHaveURL(/\/reprise$/);
	await page.goto('/aujourdhui');
	await expect(page).toHaveURL(/\/reprise$/);
	await expect(page.getByTestId('reprise')).toBeVisible();
});
