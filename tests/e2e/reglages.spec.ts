import { expect, test, type Page } from '@playwright/test';
import { fileOf, readDownload } from './helpers-node.mjs';
import { emptyBackup, noShareSheet, readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });

// « Données » is a zone, not an accordion group, since the v4 redesign: nothing to open.
const open = async (page: Page, group: string) => {
	if (group !== 'donnees') await page.getByTestId(`group-${group}-summary`).click();
};

test('N-07 : groupes repliés au départ', async ({ page }) => {
	await page.goto('/reglages');
	for (const g of ['affichage', 'voix', 'sons', 'seance', 'coach', 'engagement'])
		await expect(page.getByTestId(`group-${g}`)).not.toHaveAttribute('open', '');
	await expect(page.getByTestId('group-voix-sub')).toHaveText('Voix active · moteur hors ligne');
	await open(page, 'voix');
	await expect(page.getByTestId('set-voice.enabled')).toBeVisible();
	const box = await page.getByTestId('set-voice.enabled').boundingBox();
	expect(box?.height).toBeGreaterThanOrEqual(56);
});

test('11-4 thème Clair appliqué tout de suite et conservé après rechargement', async ({ page }) => {
	await page.goto('/reglages');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await open(page, 'affichage');
	await page.getByTestId('theme-light').tap();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await open(page, 'affichage');
	await expect(page.getByTestId('theme-light')).toHaveAttribute('aria-checked', 'true');

	await page.getByTestId('theme-system').tap();
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('11-5 taille du compteur Grande : un événement SettingChanged, conservé', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/reglages');
	await open(page, 'affichage');
	await expect(page.getByTestId('set-display.counterSize-huge')).toHaveAttribute(
		'aria-checked',
		'true'
	);
	await page.getByTestId('set-display.counterSize-large').tap();
	await expect(page.getByTestId('set-display.counterSize-large')).toHaveAttribute(
		'aria-checked',
		'true'
	);
	const changes = (await readEvents(page)).filter((e) => e.type === 'SettingChanged');
	expect(changes.map((e) => e.payload)).toEqual([{ key: 'display.counterSize', value: 'large' }]);

	await page.reload();
	await open(page, 'affichage');
	await expect(page.getByTestId('set-display.counterSize-large')).toHaveAttribute(
		'aria-checked',
		'true'
	);
	expect(errors).toEqual([]);
});

test('réglages : interrupteur, volume, moteur vocal et repos fixe sont des événements', async ({
	page
}) => {
	await page.goto('/reglages');
	await open(page, 'sons');
	await page.getByTestId('set-feedback.volume-low').tap();
	await page.getByTestId('set-feedback.sounds').tap();
	await open(page, 'voix');
	await page.getByTestId('set-voice.engine-webspeech').tap();
	await expect(page.getByTestId('set-voice.engine-vosk')).toHaveAttribute('aria-checked', 'false');
	await open(page, 'seance');
	await expect(page.getByTestId('set-session.fixedRestS')).toHaveCount(0);
	await page.getByTestId('set-session.rest-fixed').tap();
	await expect(page.getByTestId('set-session.fixedRestS')).toBeVisible();

	const changes = (await readEvents(page))
		.filter((e) => e.type === 'SettingChanged')
		.map((e) => e.payload);
	expect(changes).toEqual([
		{ key: 'feedback.volume', value: 'low' },
		{ key: 'feedback.sounds', value: false },
		{ key: 'voice.engine', value: 'webspeech' },
		{ key: 'session.rest', value: 'fixed' }
	]);
});

test('S19 : exporter écrit lastExportAt et le fichier porte la version', async ({ page }) => {
	await noShareSheet(page);
	await page.goto('/reglages');
	await open(page, 'donnees');
	await expect(page.getByTestId('export')).toContainText('Jamais exporté');
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByTestId('export').tap()
	]);
	expect(download.suggestedFilename()).toMatch(/^helio-\d{4}-\d{2}-\d{2}\.json$/);
	const file = JSON.parse(await readDownload(download));
	expect(file.format).toBe('helio-backup');
	expect(file.appVersion).toBe('0.0.1');
	await expect(page.getByTestId('export')).toContainText('Dernier export');
	const events = await readEvents(page);
	expect(
		events.some((e) => e.type === 'SettingChanged' && e.payload.key === 'data.lastExportAt')
	).toBe(true);
});

test('S19 : un fichier vide est refusé, les données restent', async ({ page }) => {
	await page.goto('/reglages');
	await open(page, 'sons');
	await page.getByTestId('set-feedback.haptics').tap();
	const before = await readEvents(page);
	await open(page, 'donnees');
	await page.getByTestId('import-file').setInputFiles(fileOf('vide.json', emptyBackup([])));
	await expect(page.getByTestId('import-error')).toContainText('vide');
	expect((await readEvents(page)).length).toBe(before.length);
});

test('S19 : un fichier illisible est refusé avec un message clair', async ({ page }) => {
	await page.goto('/reglages');
	await open(page, 'donnees');
	await page.getByTestId('import-file').setInputFiles(fileOf('x.json', 'pas du json'));
	await expect(page.getByTestId('import-error')).toContainText('sauvegarde');
});

test('S19 : importer une sauvegarde valide après aperçu', async ({ page }) => {
	await page.goto('/reglages');
	const event = {
		id: 'a1',
		at: 1_700_000_000_000,
		v: 1,
		type: 'SettingChanged',
		payload: { key: 'display.hand', value: 'left' }
	};
	await open(page, 'donnees');
	await page.getByTestId('import-file').setInputFiles(fileOf('ok.json', emptyBackup([event])));
	await expect(page.getByTestId('import-preview')).toContainText('1 événements');
	await page.getByTestId('import-confirm').tap();
	await expect(page.getByTestId('import-error')).toHaveCount(0);
	await expect(page.getByTestId('data-message')).toHaveText('Données restaurées.');
	const events = await readEvents(page);
	expect(events).toHaveLength(1);
	expect(events[0].payload).toEqual({ key: 'display.hand', value: 'left' });
});

test('S19 : tout effacer, annulable pendant 10 s', async ({ page }) => {
	await page.goto('/reglages');
	await open(page, 'sons');
	await page.getByTestId('set-feedback.haptics').tap();
	await expect.poll(async () => (await readEvents(page)).length).toBe(1);
	await open(page, 'donnees');
	await page.getByTestId('erase').tap();
	await page.getByTestId('erase-confirm').tap();
	await expect(page.getByTestId('toast')).toContainText('Données effacées');
	await expect.poll(async () => (await readEvents(page)).length).toBe(0);
	await page.getByTestId('toast-undo').tap();
	await expect.poll(async () => (await readEvents(page)).length).toBe(1);
});

test('annonces vocales : chaque repère se coupe, le mode silencieux coupe tout', async ({
	page
}) => {
	await page.goto('/reglages');
	await expect(page.getByTestId('group-annonces-sub')).toHaveText('6 sur 6 actives');
	await open(page, 'annonces');
	await page.getByTestId('set-voice.cue.holdMarks').tap();
	await expect(page.getByTestId('group-annonces-sub')).toHaveText('5 sur 6 actives');
	await open(page, 'sons');
	await page.getByTestId('set-feedback.silent').tap();
	await expect(page.getByTestId('group-sons-sub')).toHaveText(
		'Mode silencieux · vibrations actives'
	);
	await expect(page.getByTestId('group-annonces-sub')).toHaveText('Coupées par le mode silencieux');
	const keys = (await readEvents(page))
		.filter((e) => e.type === 'SettingChanged')
		.map((e) => (e.payload as { key: string; value: unknown }).key);
	expect(keys).toEqual(expect.arrayContaining(['voice.cue.holdMarks', 'feedback.silent']));
	await page.reload();
	await expect(page.getByTestId('group-sons-sub')).toHaveText(
		'Mode silencieux · vibrations actives'
	);
});
