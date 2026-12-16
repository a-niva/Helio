import { expect, test } from '@playwright/test';
import { doSet, done, journal, startCompact, laterMic, watch } from './seance-helpers';

type Page = import('@playwright/test').Page;

async function finishCompact(page: Page) {
	for (let i = 0; i < 9; i++) {
		if (i < 8) await doSet(page);
		else {
			await done(page).click();
			const side = page.getByTestId('side-go');
			if (await side.isVisible().catch(() => false)) {
				await side.click();
				await done(page).click();
			}
		}
	}
	await expect(page).toHaveURL(/\/seance\/bilan$/);
}

/** One earlier, lighter session of the demo exercises: today's sets beat it. */
async function seedHistory(page: Page) {
	// The app opens (and creates) the database on load: wait for it before seeding.
	await expect(page.getByTestId('start-demo')).toBeVisible();
	await page.waitForFunction(async () => {
		const dbs = await indexedDB.databases();
		return dbs.some((d) => d.name === 'helio');
	});
	await page.evaluate(
		() =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('events', 'readwrite');
					const store = tx.objectStore('events');
					const at = Date.now() - 3 * 86_400_000;
					store.add({
						id: 'seed-bs',
						at,
						v: 1,
						type: 'SessionStarted',
						payload: {
							sessionId: 'seed-bilan',
							readiness: null,
							plan: { sessionId: 'seed-bilan', name: 'x', estimatedMin: 30, checks: [], blocks: [] }
						}
					});
					store.add({
						id: 'seed-b1',
						at: at + 60_000,
						v: 1,
						type: 'SetLogged',
						payload: {
							sessionId: 'seed-bilan',
							blockId: 'seed-bilan-b',
							exerciseId: 'goblet-squat',
							setIndex: 0,
							result: {
								mode: 'load_reps',
								load: { kind: 'implement', kg: 1, count: 1 },
								reps: 1,
								holdS: null,
								rir: 3,
								tempo: { eccentricS: 0, pauseS: 0 },
								side: 'both'
							},
							channel: 'tap',
							voiceFilled: []
						}
					});
					store.add({
						id: 'seed-be',
						at: at + 3_600_000,
						v: 1,
						type: 'SessionEnded',
						payload: { sessionId: 'seed-bilan', feeling: null }
					});
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				};
			})
	);
}

test('V2 bilan sans record : séance complète, séries en os, sans tampon', async ({ page }) => {
	const { errors } = watch(page);
	await startCompact(page);
	await finishCompact(page);
	await expect(page.getByTestId('bilan')).toHaveAttribute('data-variant', 'complete');
	await expect(page.getByTestId('bilan-title')).toHaveText('Séance complète');
	await expect(page.getByTestId('kpi')).toContainText('9');
	await expect(page.getByTestId('record')).toHaveCount(0);
	await expect(page.getByTestId('record-stamp')).toHaveCount(0);
	await expect(page.getByTestId('bilan-finish')).toBeVisible();
	expect(errors).toEqual([]);
});

test('V2 bilan avec record : compteur, tampon, liste, ressenti à bascule', async ({ page }) => {
	await laterMic(page);
	await page.goto('/seance?plan=compact');
	await seedHistory(page);
	await page.reload();
	await expect(page.getByTestId('start-demo')).toBeVisible();
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await finishCompact(page);

	await expect(page.getByTestId('bilan')).toHaveAttribute('data-variant', 'record');
	await expect(page.getByTestId('bilan-title')).toHaveText('Bien joué');
	await expect(page.getByTestId('record-stamp')).toBeVisible();
	await expect(page.getByTestId('kpi')).toContainText('1');
	await expect(page.getByTestId('record')).toHaveCount(1);
	await expect(page.getByTestId('record')).toContainText('avant');

	// Chips only select and deselect; nothing ends the session.
	const ok = page.getByTestId('feel-ok');
	await ok.click();
	await expect(ok).toHaveAttribute('aria-pressed', 'true');
	await page.getByTestId('feel-hard').click();
	await expect(ok).toHaveAttribute('aria-pressed', 'false');
	await page.getByTestId('feel-hard').click();
	await expect(page.getByTestId('feel-hard')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByTestId('toast')).toHaveCount(0);

	await page.getByTestId('feel-easy').click();
	await page.getByTestId('bilan-finish').click();
	await expect(page.getByTestId('toast')).toBeVisible();
	await expect(page).toHaveURL(/\/(onboarding|aujourdhui)$/, { timeout: 10_000 });
	const ended = await journal(page, 'SessionEnded');
	expect(ended.at(-1)!.payload.feeling).toBe('easy');
});

test('V2 bilan : Terminer sans ressenti enregistre aucun ressenti', async ({ page }) => {
	await startCompact(page);
	await finishCompact(page);
	await page.getByTestId('bilan-finish').click();
	await expect(page).toHaveURL(/\/(onboarding|aujourdhui)$/, { timeout: 10_000 });
	const ended = await journal(page, 'SessionEnded');
	expect(ended).toHaveLength(1);
	expect(ended[0].payload.feeling).toBeNull();
});
