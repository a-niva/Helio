import { expect, test } from '@playwright/test';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

test('S18 : une modification est un événement et recalcule le compteur', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/materiel');
	const count = page.getByTestId('feasible-count');
	await expect(count).toBeVisible();
	const before = Number(await count.textContent());

	await page.getByTestId('eq-dumbbells-toggle').tap();
	await expect(page.getByTestId('loads')).toContainText('12 charges');
	await page.getByTestId('eq-pullup-toggle').tap();
	await expect(count).not.toHaveText(String(before));

	await expect
		.poll(async () => (await readEvents(page)).filter((e) => e.type === 'EquipmentChanged').length)
		.toBeGreaterThan(0);
	const events = (await readEvents(page)).filter((e) => e.type === 'EquipmentChanged');
	const last = events.at(-1)?.payload.equipment as { items: { kind: string }[] };
	expect(last.items.map((i) => i.kind)).toEqual(['dumbbell_adjustable', 'pullup_bar']);

	await page.reload();
	await expect(page.getByTestId('eq-pullup')).toHaveAttribute('data-on', 'true');
	await expect(page.getByTestId('eq-dumbbells')).toHaveAttribute('data-on', 'true');
	expect(errors).toEqual([]);
});

test('S18 : les interrupteurs font 56 px et les élastiques ont des pastilles nommées', async ({
	page
}) => {
	await page.goto('/materiel');
	await page.getByTestId('eq-bands-toggle').tap();
	for (const label of ['Légère', 'Moyenne', 'Forte'])
		await expect(page.getByTestId('band-pills')).toContainText(label);
	const box = await page.getByTestId('eq-bench-toggle').boundingBox();
	expect(box?.height).toBeGreaterThanOrEqual(56);
});

test('S18 : minimum, maximum et pas changent les charges possibles', async ({ page }) => {
	await page.goto('/materiel');
	await page.getByTestId('eq-dumbbells-toggle').tap();
	const loads = page.getByTestId('loads');
	await expect(loads).toContainText('12 charges');
	await page.getByRole('button', { name: 'Plus : Pas' }).tap();
	await expect(loads).toContainText('9 charges');
});

test('S18 : « Inclinable » n’existe que sous un banc actif, et « Moyenne » n’est pas coupée', async ({
	page
}) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto('/materiel');
	await expect(page.getByTestId('bench-incline')).toHaveCount(0);
	await page.getByTestId('eq-bench-toggle').tap();
	await expect(page.getByTestId('bench-incline')).toBeVisible();
	await page.getByTestId('eq-bands-toggle').tap();
	const chip = page.getByTestId('band-medium');
	const clipped = await chip.evaluate((el) => el.scrollWidth > el.clientWidth);
	expect(clipped).toBe(false);
});
