import { expect, test } from '@playwright/test';
import { EXERCISES, feasibleExercises } from '../../src/lib/catalog';
import { STR, fmt } from '../../src/lib/ui/strings.fr';
import type { Equipment } from '../../src/lib/domain';
import { readEvents, spyPermissions, watch } from './helpers-l11';

test.use({ hasTouch: true });

const names = (eq: Equipment) => new Set(feasibleExercises(eq, EXERCISES).map((e) => e.name));

test('11-1 onboarding au tap, du début à Ton plan, sans clavier ni permission', async ({
	page
}) => {
	const errors = watch(page);
	const permissionCalls = await spyPermissions(page);
	const started = Date.now();
	await page.goto('/onboarding');

	await expect(page.getByTestId('step-label')).toContainText('Étape 1 sur 5');
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 2 sur 5');
	await page.getByTestId('exp-intermediate').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 3 sur 5');

	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();

	await expect(page.getByTestId('step-label')).toContainText('Étape 4 sur 5');
	await expect(page.getByTestId('family-picker')).toBeVisible();
	const squat = page.getByTestId('family-squat');
	await expect(squat).toHaveAttribute('data-state', 'none');
	await squat.tap();
	await expect(squat).toHaveAttribute('data-state', 'like');
	await expect(squat).toHaveAttribute('aria-label', 'Squats : j’aime');
	await squat.tap();
	await expect(squat).toHaveAttribute('data-state', 'avoid');
	await squat.tap();
	await expect(squat).toHaveAttribute('data-state', 'none');
	await squat.tap();
	await page.getByTestId('continue').tap();

	await expect(page.getByTestId('step-label')).toContainText('Étape 5 sur 5');
	await page.getByTestId('day-1').tap();
	await page.getByTestId('min-30').tap();
	await page.getByTestId('continue').tap();

	await expect(page).toHaveURL(/\/onboarding\/plan$/);
	await expect(page.getByTestId('plan-title')).toHaveText(STR['L-26'].title);
	await expect(page.getByTestId('plan-body')).toHaveText(fmt(STR['L-26'].body, { n: 4, min: 30 }));
	expect(Date.now() - started).toBeLessThan(60_000);
	expect(await permissionCalls()).toEqual([]);

	const events = await readEvents(page);
	const profile = events.find((e) => e.type === 'ProfileSet');
	expect(profile?.payload).toMatchObject({
		profile: {
			goal: 'hypertrophy',
			experience: 'intermediate',
			sessionsPerWeek: 4,
			sessionMinutes: 30
		}
	});
	expect(events.some((e) => e.type === 'EquipmentChanged')).toBe(true);
	expect(
		events.some(
			(e) =>
				e.type === 'SettingChanged' &&
				e.payload.key === 'preferences.families' &&
				(e.payload.value as Record<string, number>).squat === 1
		)
	).toBe(true);
	expect(errors).toEqual([]);

	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
});

test('étape 4 : les familles tiennent à 360 px, sans débordement', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.goto('/onboarding?etape=4');
	const first = page.getByTestId('family-squat');
	await expect
		.poll(async () => {
			const b = await first.boundingBox();
			return b ? b.x + b.width : 999;
		})
		.toBeLessThanOrEqual(360);
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
		.toBeLessThanOrEqual(360);
});

test('11-2 haltères Fixes : paires en pastilles, le compteur change', async ({ page }) => {
	await page.goto('/onboarding?etape=3');
	const count = page.getByTestId('feasible-count');
	const bodyweight = Number(await count.textContent());
	expect(bodyweight).toBeGreaterThan(0);

	await page.getByTestId('eq-dumbbells-toggle').tap();
	await expect(count).not.toHaveText(String(bodyweight));
	const adjustable = Number(await count.textContent());
	expect(adjustable).toBeGreaterThan(bodyweight);

	await page.getByTestId('dumbbell-mode-fixed').tap();
	await expect(page.getByTestId('fixed-pairs')).toBeVisible();
	await expect(count).toHaveText(String(bodyweight));
	await page.getByTestId('pair-10').tap();
	await page.getByTestId('pair-20').tap();
	await expect(page.getByTestId('pair-10')).toHaveAttribute('aria-checked', 'true');
	await expect(count).not.toHaveText(String(bodyweight));
});

test('11-3 Ton plan ne contient aucun exercice infaisable', async ({ page }) => {
	await page.goto('/onboarding?etape=3');
	await page.getByTestId('eq-dumbbells-toggle').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('eq-bench-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);

	const eq: Equipment = {
		items: [
			{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
			{ kind: 'bench', incline: true },
			{ kind: 'pullup_bar' }
		]
	};
	const ok = names(eq);
	const first = (await page.getByTestId('plan-sub').first().textContent()) ?? '';
	const planned = first.split(', ');
	expect(planned.length).toBeGreaterThan(1);
	for (const n of planned) expect(ok.has(n), n).toBe(true);
	await expect(page.getByTestId('taken-equipment')).toContainText('Haltères 2 à 24');
	await expect(page.getByTestId('plan-day')).toHaveCount(3);
});

test('tout passé : plan poids du corps, 3 jours', async ({ page }) => {
	await page.goto('/onboarding');
	await page.getByTestId('skip').tap();
	await page.getByTestId('skip').tap();
	await page.getByTestId('skip').tap();
	await page.getByTestId('skip').tap();
	await page.getByTestId('skip').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);
	await expect(page.getByTestId('plan-day')).toHaveCount(3);
	await expect(page.getByTestId('taken-equipment')).toHaveText('Poids du corps');
	const names0 = names({ items: [] });
	const sub = (await page.getByTestId('plan-sub').first().textContent()) ?? '';
	for (const n of sub.split(', ')) expect(names0.has(n), n).toBe(true);
});

test('Modifier ramène à l’étape matériel avec les choix faits', async ({ page }) => {
	await page.goto('/onboarding?etape=3');
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);
	await page.getByTestId('modify').tap();
	await expect(page).toHaveURL(/etape=3/);
	await expect(page.getByTestId('step-label')).toContainText('Étape 3 sur 5');
	await expect(page.getByTestId('eq-pullup')).toHaveAttribute('data-on', 'true');
});

test('« Rien de tout ça » passe à l’étape suivante sans matériel', async ({ page }) => {
	await page.goto('/onboarding?etape=3');
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('no-equipment').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 4 sur 5');
	await page.getByTestId('continue').tap();
	await page.getByTestId('continue').tap();
	await expect(page.getByTestId('taken-equipment')).toHaveText('Poids du corps');
});

test('retour aux étapes 2 à 5 en gardant les réponses', async ({ page }) => {
	await page.goto('/onboarding');
	await expect(page.getByTestId('onboarding-back')).toHaveCount(0);
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(page.getByTestId('onboarding-back')).toBeVisible();
	await page.getByTestId('exp-intermediate').tap();
	await page.getByTestId('eq-pullup-toggle').tap();
	await page.getByTestId('continue').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 4 sur 5');
	await page.getByTestId('onboarding-back').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 3 sur 5');
	await expect(page.getByTestId('eq-pullup')).toHaveAttribute('data-on', 'true');
	await page.getByTestId('onboarding-back').tap();
	await page.getByTestId('onboarding-back').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 1 sur 5');
});

test('étape 5 : les 7 jours tiennent en une ligne à 360 px', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.goto('/onboarding?etape=5');
	// Wait for the step entry slide to settle before measuring (it starts a few px off).
	await expect
		.poll(async () => {
			const b = await page.getByTestId('day-6').boundingBox();
			return b!.x + b!.width;
		})
		.toBeLessThanOrEqual(360);
	const boxes = await Promise.all(
		[0, 1, 2, 3, 4, 5, 6].map((i) => page.getByTestId(`day-${i}`).boundingBox())
	);
	const tops = new Set(boxes.map((b) => Math.round(b!.y)));
	expect(tops.size).toBe(1);
	expect(new Set(boxes.map((b) => Math.round(b!.width))).size).toBe(1);
	for (const b of boxes) expect(b!.x + b!.width).toBeLessThanOrEqual(360);
	const day = page.getByTestId('day-2');
	const before = await day.getAttribute('aria-checked');
	await day.tap();
	await expect(day).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
	await expect(day).toHaveAttribute('aria-label', 'mercredi');
});

test('avec un profil, /onboarding renvoie vers Aujourd’hui sauf avec etape=', async ({ page }) => {
	await page.goto('/onboarding');
	for (let i = 0; i < 5; i++) await page.getByTestId('skip').tap();
	await expect(page).toHaveURL(/\/onboarding\/plan$/);
	await page.getByTestId('start').tap();
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await page.goto('/onboarding');
	await expect(page).toHaveURL(/\/aujourdhui$/);
	await page.goto('/onboarding?etape=2');
	await expect(page.getByTestId('step-label')).toContainText('Étape 2 sur 5');
});

test('une carte touchée passe en état choisi avant d’avancer', async ({ page }) => {
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(page.getByTestId('goal-hypertrophy')).toHaveClass(/chosen/);
	await expect(page.getByTestId('step-label')).toContainText('Étape 2 sur 5');
});

test('mouvement réduit : la carte avance sans délai', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/onboarding');
	await page.getByTestId('goal-hypertrophy').tap();
	await expect(page.getByTestId('step-label')).toContainText('Étape 2 sur 5');
});
