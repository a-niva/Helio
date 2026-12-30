import { expect, test, type Page } from '@playwright/test';
import { EXERCISES } from '../../src/lib/catalog/exercises';
import { readEvents, watch } from './helpers-l11';
import { laterMic, startCompact } from './seance-helpers';

test.use({ hasTouch: true });

/** Onboarding with dumbbells and a pull-up bar, every day ticked (never a rest day), 45 min. */
async function onboard(page: Page) {
	await laterMic(page);
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await page.getByTestId('exp-intermediate').tap();
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	for (const d of [1, 3, 5, 6]) await page.getByTestId(`day-${d}`).tap();
	await page.getByTestId('min-45').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await expect(page.getByTestId('today')).toBeVisible();
}

async function openReplace(page: Page) {
	await page.getByTestId('more').tap();
	await page.getByTestId('replace').tap();
	await expect(page).toHaveURL(/\/seance\/remplacer$/);
	await expect(page.getByTestId('replace-sheet')).toBeVisible();
	await expect(page.getByTestId('alt-row').first()).toBeVisible();
}

test('13-1 remplacer sans motif : 1 tap sur la 1re alternative, la série démarre', async ({
	page
}) => {
	const errors = watch(page);
	await startCompact(page);
	const before = (await page.locator('h1').first().textContent())?.trim();
	await openReplace(page);

	// E08-03 : format unique, E08-04 : Fermer
	for (const v of await page.getByTestId('alt-value').allTextContents())
		expect(v.trim()).toMatch(/^(élastique .+\s×\s\d+|(2\s×\s)?[\d,]+\skg|×\s\d+|\d+\ss)$/);
	await expect(page.getByTestId('sheet-close')).toBeVisible();
	await expect(page.getByTestId('pain-zones')).toHaveCount(0);

	const target = (await page.getByTestId('alt-row').first().locator('b').textContent())?.trim();
	await page.getByTestId('alt-row').first().tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(page.locator('h1').first()).toHaveText(target!);
	expect(target).not.toBe(before);

	const events = await readEvents(page);
	const swap = events.find((e) => e.type === 'ExerciseSwapped');
	expect(swap?.payload).toMatchObject({ reason: null });
	expect(events.some((e) => e.type === 'CautionReported')).toBe(false);
	await expect(page.getByTestId('replace-sheet')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('13-2 Douleur → Épaule → alternative : CautionReported, 4 taps', async ({ page }) => {
	const errors = watch(page);
	await startCompact(page);
	await openReplace(page);

	await page.getByTestId('reason-pain').tap();
	await expect(page.getByTestId('pain-zones')).toContainText('Où as-tu mal');
	for (const z of [
		'neck',
		'shoulder',
		'elbow',
		'wrist',
		'upper_back',
		'lower_back',
		'hip',
		'knee',
		'ankle'
	]) {
		const box = await page.getByTestId(`pain-zone-${z}`).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(48);
	}
	await page.getByTestId('pain-zone-shoulder').tap();
	await expect(page.getByTestId('pain-effect')).toHaveText(
		'Épaule : exercices allégés pendant 2 semaines.'
	);
	await page.getByTestId('alt-row').first().tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);

	const events = await readEvents(page);
	const caution = events.filter((e) => e.type === 'CautionReported');
	expect(caution).toHaveLength(1);
	expect(caution[0].payload).toMatchObject({ zone: 'shoulder' });
	expect(events.find((e) => e.type === 'ExerciseSwapped')?.payload).toMatchObject({
		reason: 'pain'
	});
	expect(errors).toEqual([]);
});

test('13-2b zones multiples, Passer et Reporter en fin', async ({ page }) => {
	await startCompact(page);
	await openReplace(page);
	await page.getByTestId('reason-pain').tap();
	await page.getByTestId('pain-zone-knee').tap();
	await page.getByTestId('pain-zone-hip').tap();
	await expect(page.getByTestId('pain-effect')).toContainText('Hanche, Genou');
	await page.getByTestId('postpone').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	let events = await readEvents(page);
	expect(events.filter((e) => e.type === 'CautionReported')).toHaveLength(2);
	expect(events.filter((e) => e.type === 'BlockAdded')).toHaveLength(1);

	await page.getByTestId('more').tap();
	await page.getByTestId('replace').tap();
	await page.getByTestId('skip').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	events = await readEvents(page);
	expect(events.filter((e) => e.type === 'ExerciseSkipped').length).toBeGreaterThanOrEqual(2);
});

test('13-2c Fermer revient à la série sans rien écrire', async ({ page }) => {
	await startCompact(page);
	await openReplace(page);
	await page.getByTestId('sheet-close').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	const events = await readEvents(page);
	expect(events.some((e) => e.type === 'ExerciseSwapped' || e.type === 'ExerciseSkipped')).toBe(
		false
	);
});

test('13-3 le ◆ ouvre S14 en 1 tap depuis S02, S03 et S04', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);

	// S02 no longer lists the values (the card is the start button): the sheet opens from S03.
	await page.getByTestId('prepare').tap();
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	await page.getByTestId('row-why').first().tap();
	const sheet = page.getByTestId('why-sheet');
	await expect(sheet).toBeVisible();
	await expect(page.getByTestId('why-value')).not.toBeEmpty();
	const reason = (await page.getByTestId('why-reason').textContent())!.trim();
	expect(reason.split(/\s+/).length).toBeLessThanOrEqual(25);
	await expect(page.getByTestId('why-confidence')).toBeVisible();
	await expect(page.getByTestId('why-data')).toBeVisible();
	for (const id of ['why-journal', 'why-lock']) {
		const box = await page.getByTestId(id).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(48);
	}
	await page.getByTestId('sheet-close').last().tap();
	await expect(sheet).toHaveCount(0);
	await page.getByTestId('sheet-close').tap();
	await expect(page.getByTestId('session-sheet')).toHaveCount(0);

	// S04
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	await expect(page.getByTestId('set-hand').or(page.getByTestId('hold-screen'))).toBeVisible();
	await page.getByTestId('coach-why').first().tap();
	await expect(page.getByTestId('why-sheet')).toBeVisible();
	await expect(page.getByTestId('why-accept')).toBeVisible();
	await expect(page.getByTestId('why-choose-open').or(page.getByTestId('why-keep'))).toBeVisible();
	await page.getByTestId('why-accept').tap();
	const events = await readEvents(page);
	const resolved = events.filter((e) => e.type === 'SuggestionResolved');
	expect(resolved).toHaveLength(1);
	expect(resolved[0].payload).toMatchObject({ outcome: 'accepted' });
	expect(errors).toEqual([]);
});

test('S14 : Choisir moi-même (steppers dans la feuille) écrit une valeur modifiée', async ({
	page
}) => {
	await onboard(page);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	await expect(page.getByTestId('set-hand').or(page.getByTestId('hold-screen'))).toBeVisible();
	await page.getByTestId('coach-why').first().tap();
	const open = page.getByTestId('why-choose-open');
	if ((await open.count()) === 0) test.skip(true, 'first value is not steppable');
	await open.tap();
	await expect(page.getByTestId('why-choose')).toBeVisible();
	await page.getByTestId('stepper-inc').last().tap();
	await page.getByTestId('why-choose-ok').tap();
	await expect
		.poll(
			async () => (await readEvents(page)).find((e) => e.type === 'SuggestionResolved')?.payload
		)
		.toMatchObject({ outcome: 'modified' });
});

test('Ne plus ajuster → Journal du coach → Rétablir', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await page.getByTestId('prepare').tap();
	await page.getByTestId('row-why').first().tap();
	await page.getByTestId('why-lock').tap();
	let events = await readEvents(page);
	const lock = events.filter((e) => e.type === 'CoachOverride');
	expect(lock).toHaveLength(1);
	expect(lock[0].payload).toMatchObject({ locked: true });

	await page.goto('/journal-coach');
	const entry = page.getByTestId('journal-entry').filter({ hasText: 'Ne plus ajuster' });
	await expect(entry).toHaveCount(1);
	await entry.getByTestId('journal-undo').tap();
	await expect(
		page.getByTestId('journal-entry').filter({ hasText: 'Ajustements rétablis' })
	).toHaveCount(1);
	events = await readEvents(page);
	expect(events.filter((e) => e.type === 'CoachOverride').at(-1)?.payload).toMatchObject({
		locked: false
	});
	expect(errors).toEqual([]);
});

test('Journal du coach : suggestions et issues, annulables', async ({ page }) => {
	await onboard(page);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/seance(\?plan=compact)?$/);
	await expect(page.getByTestId('set-hand').or(page.getByTestId('hold-screen'))).toBeVisible();
	await page.getByTestId('coach-why').first().tap();
	await page.getByTestId('why-accept').tap();
	await expect
		.poll(async () => (await readEvents(page)).some((e) => e.type === 'SuggestionResolved'))
		.toBe(true);
	await page.goto('/journal-coach');
	const first = page.getByTestId('journal-entry').filter({ hasText: 'acceptée' }).first();
	await expect(first).toBeVisible();
	const undo = first.getByTestId('journal-undo');
	if ((await undo.count()) > 0) {
		await expect(undo).toHaveText(/^Remettre /);
		await undo.tap();
		const events = await readEvents(page);
		expect(events.filter((e) => e.type === 'SuggestionResolved').at(-1)?.payload).toMatchObject({
			outcome: 'refused'
		});
	}
});

test('journal vide : état vide et action', async ({ page }) => {
	await page.goto('/journal-coach');
	await expect(page.getByTestId('journal-empty')).toBeVisible();
	await expect(page.getByTestId('journal-empty').getByRole('link')).toHaveText('Voir ma séance');
});

test('13-4 charge maximale : l’échelle est affichée, barreau en cours en --current', async ({
	page
}) => {
	const errors = watch(page);
	await onboard(page);

	const maxKg = await page.evaluate(
		() =>
			new Promise<number>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const q = open.result.transaction('events').objectStore('events').getAll();
					q.onsuccess = () => {
						let max = 24;
						for (const e of q.result as { type: string; payload: { equipment?: unknown } }[]) {
							if (e.type !== 'EquipmentChanged') continue;
							const items = (e.payload.equipment as { items: { kind: string; maxKg?: number }[] })
								.items;
							for (const it of items) if (it.kind === 'dumbbell_adjustable') max = it.maxKg ?? max;
						}
						resolve(max);
					};
				};
			})
	);

	const ids = EXERCISES.filter(
		(e) =>
			(e.loadKind === 'dumbbell_pair' || e.loadKind === 'dumbbell_single') &&
			e.requires.every((k) => k === 'dumbbell_adjustable' || k === 'bench' || k === 'mat')
	).map((e) => ({ id: e.id, count: e.loadKind === 'dumbbell_pair' ? 2 : 1 }));
	expect(ids.length).toBeGreaterThan(3);
	await page.evaluate(
		({ ids, maxKg }) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('helio');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('events', 'readwrite');
					const store = tx.objectStore('events');
					const now = Date.now();
					let n = 0;
					for (let s = 0; s < 4; s++) {
						const sessionId = `seed${s}`;
						const at = now - (14 - s * 3) * 86_400_000;
						store.add({
							id: `seed-s${s}`,
							at,
							v: 1,
							type: 'SessionStarted',
							payload: {
								sessionId,
								readiness: null,
								plan: { sessionId, name: 'x', estimatedMin: 30, checks: [], blocks: [] }
							}
						});
						for (const { id, count } of ids)
							for (let i = 0; i < 3; i++)
								store.add({
									id: `seed-e${n++}`,
									at: at + 60_000 + n,
									v: 1,
									type: 'SetLogged',
									payload: {
										sessionId,
										blockId: `${sessionId}-${id}`,
										exerciseId: id,
										setIndex: i,
										result: {
											mode: 'load_reps',
											load: { kind: 'implement', kg: maxKg, count },
											reps: 15,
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
							id: `seed-end${s}`,
							at: at + 3_600_000,
							v: 1,
							type: 'SessionEnded',
							payload: { sessionId, feeling: null }
						});
					}
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				};
			}),
		{ ids, maxKg }
	);

	await page.goto('/preparer');
	await expect(page.getByTestId('session-sheet')).toBeVisible();
	const whys = page.getByTestId('row-why');
	await expect(whys.first()).toBeVisible();
	const count = await whys.count();
	let found = false;
	for (let i = 0; i < count && !found; i++) {
		await whys.nth(i).tap();
		await expect(page.getByTestId('why-sheet')).toBeVisible();
		if ((await page.getByTestId('why-ladder').count()) > 0) {
			found = true;
			const cells = page.getByTestId('why-rung');
			expect(await cells.count()).toBe(5);
			for (let k = 0; k < 5; k++) {
				const box = await cells.nth(k).boundingBox();
				expect(box!.height).toBeGreaterThanOrEqual(39.5); // 40 px, sub-pixel rounding
			}
			const current = page.locator('[data-testid="why-rung"][data-current="true"]');
			await expect(current).toHaveCount(1);
			await expect(current).toHaveAttribute('aria-current', 'step');
			const bg = await current.evaluate((el) => getComputedStyle(el).backgroundColor);
			const cur = await page.evaluate(() => {
				const probe = document.createElement('i');
				probe.style.background = 'var(--current)';
				document.body.append(probe);
				const c = getComputedStyle(probe).backgroundColor;
				probe.remove();
				return c;
			});
			expect(bg).toBe(cur);
		}
		await page.getByTestId('sheet-close').last().tap();
	}
	expect(found, `ladder among ${count} coach values`).toBe(true);
	expect(errors).toEqual([]);
});
