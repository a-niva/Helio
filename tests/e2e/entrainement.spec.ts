import { expect, test, type Page } from '@playwright/test';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

async function onboard(page: Page) {
	await page.goto('/onboarding');
	for (let step = 1; step <= 5; step++) {
		await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', String(step));
		await page.getByTestId('skip').tap();
	}
	await expect(page).toHaveURL(/\/onboarding\/plan/);
}

const last = async (page: Page, key: string) =>
	(await readEvents(page))
		.filter((e) => e.type === 'SettingChanged' && e.payload.key === key)
		.at(-1)?.payload.value;

const lastProfile = async (page: Page) =>
	(await readEvents(page)).filter((e) => e.type === 'ProfileSet').at(-1)?.payload.profile;

test('les jours changent le découpage et l’objectif hebdomadaire', async ({ page }) => {
	const errors = watch(page);
	await onboard(page);
	await page.goto('/reglages');
	await expect(page.getByTestId('link-training')).toContainText('Lun., mer., ven. · 45\u00a0min');
	await page.getByTestId('link-training').tap();
	await expect(page.getByTestId('consequence')).toContainText('Corps entier A / B');

	await page.getByTestId('day-5').tap();
	await expect(page.getByTestId('consequence')).toContainText('Haut / Bas');
	await expect.poll(() => last(page, 'engagement.days')).toEqual([0, 2, 4, 5]);
	await expect.poll(() => last(page, 'engagement.weeklyGoal')).toBe(4);
	await expect.poll(() => lastProfile(page)).toMatchObject({ sessionsPerWeek: 4 });

	await page.reload();
	await expect(page.getByTestId('day-5')).toHaveAttribute('aria-checked', 'true');
	await page.getByTestId('back').tap();
	await expect(page).toHaveURL(/\/reglages/);
	expect(errors).toEqual([]);
});

test('durée, objectif et expérience sont conservés', async ({ page }) => {
	await onboard(page);
	await page.goto('/entrainement');
	await page.getByTestId('min-30').tap();
	await page.getByTestId('goal-strength').tap();
	await page.getByTestId('exp-advanced').tap();
	await expect
		.poll(() => lastProfile(page))
		.toMatchObject({ sessionMinutes: 30, goal: 'strength', experience: 'advanced' });
	await page.reload();
	await expect(page.getByTestId('min-30')).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByTestId('goal-strength')).toHaveAttribute('aria-checked', 'true');
	await expect(page.getByTestId('exp-advanced')).toHaveAttribute('aria-checked', 'true');
});

test('au moins un jour, cibles de 44 px et pas de débordement à 360 px', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await onboard(page);
	await page.goto('/entrainement');
	for (const day of [0, 2, 4]) await page.getByTestId(`day-${day}`).tap();
	await expect(page.getByTestId('day-4')).toHaveAttribute('aria-checked', 'true');
	const box = await page.getByTestId('day-4').boundingBox();
	expect(box?.width).toBeGreaterThanOrEqual(44);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth
	);
	expect(overflow).toBe(false);
});
