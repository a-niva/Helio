/* The moments around the session: after it, between two, on a new phone. */
import { expect, test, type Page } from '@playwright/test';
import { onboard } from './helpers-l10';
import { fileOf } from './helpers-node.mjs';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

interface Seed {
	id: string;
	sets: number;
	free?: boolean;
	undone?: boolean;
}

/** A session that ended an hour ago, written straight into the journal. */
async function seed(page: Page, s: Seed) {
	await page.evaluate(
		({ id, sets, free, undone }) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('events', 'readwrite');
					const store = tx.objectStore('events');
					// Never before midnight: « today » must hold whenever the suite runs.
					const midnight = new Date().setHours(0, 0, 0, 0);
					const start = Math.max(midnight + 1000, Date.now() - 3_600_000);
					let k = 0;
					const add = (type: string, eventId: string, payload: unknown) =>
						store.add({ id: eventId, at: start + k++, v: 1, type, payload });
					const block = {
						blockId: 'b0',
						exerciseId: 'goblet-squat',
						sets: [],
						restS: 90,
						supersetWith: null,
						rung: null
					};
					add('SessionStarted', `${id}-s`, {
						sessionId: id,
						readiness: null,
						plan: {
							sessionId: id,
							name: free ? 'Séance libre' : 'Corps entier A',
							blocks: free ? [] : [block],
							estimatedMin: 30,
							checks: []
						}
					});
					for (let i = 0; i < sets; i++)
						add('SetLogged', `${id}-${i}`, {
							sessionId: id,
							blockId: 'b0',
							exerciseId: 'goblet-squat',
							setIndex: i,
							channel: 'tap',
							voiceFilled: [],
							result: {
								mode: 'load_reps',
								load: { kind: 'implement', kg: 10, count: 1 },
								reps: 10,
								holdS: null,
								rir: 2,
								tempo: { eccentricS: 0, pauseS: 0 },
								side: 'both'
							}
						});
					add('SessionEnded', `${id}-e`, { sessionId: id, feeling: null });
					if (undone)
						for (let i = 0; i < sets; i++)
							add('SetUndone', `${id}-u${i}`, { setEventId: `${id}-${i}`, channel: 'tap' });
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				};
			}),
		s
	);
	await page.reload();
}

async function home(page: Page) {
	await onboard(page);
	await page.goto('/aujourdhui');
	await expect(page.getByTestId('today')).toBeVisible();
}

test('après la séance : « Fait pour aujourd’hui », aperçu de la suite, puis relance possible', async ({
	page
}) => {
	const errors = watch(page);
	await home(page);
	await seed(page, { id: 'full', sets: 8 });
	await expect(page.getByTestId('done-day')).toContainText('Fait pour aujourd’hui');
	await expect(page.getByTestId('done-meta')).toContainText('8 séries');
	await expect(page.getByTestId('start')).toHaveCount(0);
	await page.getByTestId('preview-next').tap();
	await expect(page.getByTestId('preview-row').first()).toBeVisible();
	await page.getByTestId('preview-action').tap();
	await expect(page.getByTestId('start')).toBeVisible();
	expect(errors).toEqual([]);
});

test('une courte séance libre laisse la séance du jour et dit ce qui change', async ({ page }) => {
	await home(page);
	await seed(page, { id: 'short', sets: 3, free: true });
	await expect(page.getByTestId('week-count')).toContainText('0 séance');
	await expect(page.getByTestId('adjustment')).toContainText('séance libre');
	await expect(page.locator('[data-testid="week-day"][aria-label*="séance courte"]')).toHaveCount(
		1
	);
});

test('une séance supprimée ne compte plus', async ({ page }) => {
	await home(page);
	await seed(page, { id: 'gone', sets: 8, undone: true });
	await expect(page.getByTestId('week-count')).toContainText('0 séance');
	await expect(page.getByTestId('done-day')).toHaveCount(0);
});

test('Plan : une ligne ouvre les exercices du jour', async ({ page }) => {
	await home(page);
	await page.getByTestId('tab-plan').tap();
	await page.getByTestId('plan-day').first().tap();
	await expect(page.getByTestId('preview-row').first()).toBeVisible();
});

test('feuille séance : forme, changer un exercice, signaler une gêne', async ({ page }) => {
	await home(page);
	if (await page.getByTestId('rest-day').isVisible()) await page.getByTestId('train-anyway').tap();
	await page.getByTestId('prepare').tap();
	await page.getByTestId('sheet-form-tired').tap();
	await expect(page.getByTestId('sheet-form-tired')).toHaveAttribute('aria-checked', 'true');
	const first = page.locator('[data-testid="sheet-row"] .lr-title').first();
	const before = await first.textContent();
	await page.getByTestId('sheet-row').first().tap();
	await page.getByTestId('swap').tap();
	await expect(page.getByTestId('past-picker')).toBeVisible();
	await page.getByTestId('past-picker').getByTestId('past-pick-row').first().tap();
	await expect(first).not.toHaveText(before ?? '');
	await expect(page.getByTestId('sheet-live')).toContainText('Remplacé par');
	await page.getByTestId('pain-toggle').tap();
	await page.getByTestId('pain-shoulder').tap();
	await page.getByTestId('pain-apply').tap();
	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'CautionReported').length)
		.toBe(1);
});

test('nouveau téléphone : la sauvegarde se restaure dès la première étape', async ({ page }) => {
	await home(page);
	await seed(page, { id: 'kept', sets: 8 });
	const events = await readEvents(page);
	await page.evaluate(
		() =>
			new Promise<void>((resolve) => {
				const open = indexedDB.open('helio');
				open.onsuccess = () => {
					const tx = open.result.transaction('events', 'readwrite');
					tx.objectStore('events').clear();
					tx.oncomplete = () => resolve();
				};
			})
	);
	await page.goto('/onboarding');
	await expect(page.getByTestId('onboarding-restore')).toBeVisible();
	const backup = JSON.stringify({
		format: 'helio-backup',
		formatVersion: 1,
		exportedAt: Date.now(),
		appVersion: '0.0.1',
		eventCount: events.length,
		events: events.map((e) => {
			const copy: Record<string, unknown> = { ...e };
			delete copy.seq;
			return copy;
		})
	});
	await page.getByTestId('onboarding-restore-file').setInputFiles(fileOf('helio.json', backup));
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('done-day')).toBeVisible();
});

test('« Version courte » : 20 minutes une fois, la durée reste modifiable', async ({ page }) => {
	await home(page);
	await page.goto('/aujourdhui?court=1');
	await expect(page.getByTestId('min-20')).toHaveAttribute('aria-checked', 'true');
	await page.getByTestId('min-45').tap();
	await expect(page.getByTestId('min-45')).toHaveAttribute('aria-checked', 'true');
});
