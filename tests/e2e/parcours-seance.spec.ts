import { expect, test } from '@playwright/test';
import { done, journal, laterMic, skip, startCompact, watch } from './seance-helpers';

test('grand écran après « Commencer », réglages pendant le repos, repos jamais coupé', async ({
	page
}) => {
	const { errors } = watch(page);
	await startCompact(page, { bigScreen: true });
	await page.getByTestId('set-start').click();
	await expect(page.getByTestId('set-posed')).toBeVisible();

	// back in hand, then to the big screen again
	await page.getByTestId('hand-mode').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await done(page).click();
	await expect(page.getByTestId('rest-timer')).toBeVisible();

	// the next set is set up while the rest runs
	await page.getByTestId('rest-setup').click();
	const sheet = page.getByTestId('setup-sheet');
	await expect(sheet.getByTestId('setup-rest')).toContainText('Le repos continue');
	await sheet.getByRole('button', { name: 'Plus une répétition' }).click();
	await page.getByTestId('setup-done').click();
	await expect(sheet).toBeHidden();

	// changing exercise leaves the rest alone
	await page.getByTestId('rest-more').click();
	await page.getByTestId('rest-skip-exercise').click();
	await expect(page.getByTestId('rest-timer')).toBeVisible();
	expect(await journal(page, 'RestEnded')).toHaveLength(0);

	// « Commencer » ends the rest and shows the big counter
	await skip(page).click();
	await expect(page.getByTestId('set-posed')).toBeVisible();
	await page.waitForTimeout(900);
	await done(page).click();
	await expect(page.getByTestId('rest-timer')).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(2);
	expect(errors).toEqual([]);
});

test('les reps saisies survivent à un rechargement', async ({ page }) => {
	await laterMic(page);
	await startCompact(page);
	await page.getByRole('button', { name: 'Plus une répétition' }).click();
	const reps = page.getByTestId('counter');
	const before = await reps.innerText();
	await page.reload();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await expect(reps).toHaveText(before);
});
