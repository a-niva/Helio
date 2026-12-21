import { expect, test, type Page } from '@playwright/test';
import { STR, fmt } from '../../src/lib/ui/strings.fr';
import { readEvents, watch } from './helpers-l11';

test.use({ hasTouch: true });
test.beforeEach(async ({ page }) => {
	await page.addInitScript(
		() => ((window as unknown as { __HELIO_E2E__: boolean }).__HELIO_E2E__ = true)
	);
});

const NUMBERS = [
	'un',
	'deux',
	'trois',
	'quatre',
	'cinq',
	'six',
	'cette',
	'huit',
	'neuf',
	'dix',
	'onze',
	'douze',
	'treize',
	'quatorze',
	'quinze',
	'seize',
	'dix sept',
	'dix huit',
	'dix neuf',
	'vingt'
];

async function say(page: Page, text: string, final = false) {
	await page.evaluate(
		([t, f]) =>
			(
				window as unknown as { __helioFakeVoice: { emit(t: string, f: boolean): void } }
			).__helioFakeVoice.emit(t as string, f as boolean),
		[text, final]
	);
}

async function countTo(page: Page, n: number) {
	let text = '';
	for (const w of NUMBERS.slice(0, n)) {
		text = text ? `${text} ${w}` : w;
		await say(page, text);
	}
}

test('11-6 S20 avec « cette » pour 7 : verdict appris, mot supprimable', async ({ page }) => {
	const errors = watch(page);
	await page.goto('/test-voix');
	await expect(page.getByTestId('state-consigne')).toBeVisible();
	await expect(page.getByRole('heading', { level: 1, name: /ta place habituelle/ })).toBeVisible();
	await expect(page.getByTestId('state-consigne')).toContainText('puis dis');
	await page.getByTestId('begin').tap();
	await expect(page.getByTestId('state-running')).toBeVisible();

	await countTo(page, 12);
	await expect(page.getByTestId('counter')).toHaveText('12');
	await expect(page.locator('[data-testid="grid"] [data-n="3"]')).toHaveAttribute(
		'data-state',
		'ok'
	);
	await expect(page.locator('[data-testid="grid"] [data-n="7"]')).toHaveAttribute(
		'data-state',
		'fill'
	);
	await expect(page.locator('[data-testid="grid"] [data-n="13"]')).toHaveAttribute(
		'data-state',
		'todo'
	);
	await countTo(page, 20);

	await expect(page.getByTestId('state-result')).toBeVisible();
	const verdict = page.getByTestId('verdict');
	await expect(verdict).toHaveAttribute('data-verdict', 'learned');
	await expect(verdict).toContainText(fmt(STR['L-27'].learned, { word: 'cette', n: 7 }));
	await expect(page.getByTestId('recognized')).toContainText('19');
	await expect(page.getByTestId('median')).toContainText('ms');
	await expect(page.getByTestId('details-body')).toBeHidden();
	await page.getByTestId('details').click();
	await expect(page.getByTestId('details-body')).toContainText('relance');

	await expect(page.getByTestId('learned-row')).toHaveCount(1);
	await expect(page.getByTestId('learned-row')).toContainText('cette');
	await expect
		.poll(async () =>
			(await readEvents(page)).some(
				(e) =>
					e.type === 'SettingChanged' &&
					e.payload.key === 'voice.personalMappings' &&
					JSON.stringify(e.payload.value) === JSON.stringify([{ word: 'cette', n: 7 }])
			)
		)
		.toBe(true);

	await page.reload();
	await expect(page.getByTestId('state-consigne')).toBeVisible();
	await page.getByTestId('begin').tap();
	await page.getByTestId('stop-run').tap();
	// The saved word is shown on the result screen once a run is over.
	await page.getByTestId('begin').tap();
	await countTo(page, 20);
	await expect(page.getByTestId('learned-row')).toHaveCount(1);
	await page.getByTestId('learned-remove').tap();
	await expect(page.getByTestId('learned-row')).toHaveCount(0);
	await expect
		.poll(async () => {
			const evs = (await readEvents(page)).filter(
				(e) => e.type === 'SettingChanged' && e.payload.key === 'voice.personalMappings'
			);
			return JSON.stringify(evs.at(-1)?.payload.value);
		})
		.toBe('[]');
	expect(errors).toEqual([]);
});

test('S20 : tous les nombres entendus donnent « Fluide. »', async ({ page }) => {
	await page.goto('/test-voix');
	await page.getByTestId('begin').tap();
	let text = '';
	for (const w of NUMBERS.map((x) => (x === 'cette' ? 'sept' : x))) {
		text = text ? `${text} ${w}` : w;
		await say(page, text);
	}
	await expect(page.getByTestId('verdict')).toHaveAttribute('data-verdict', 'good');
	await expect(page.getByTestId('verdict')).toContainText(STR['L-27'].good);
	await expect(page.getByTestId('recognized')).toContainText('20');
});

test('S20 : arrêter en route puis « stop », le verdict dit que c’est difficile', async ({
	page
}) => {
	await page.goto('/test-voix');
	await page.getByTestId('begin').tap();
	await countTo(page, 5);
	await say(page, 'un deux trois quatre cinq stop', true);
	await expect(page.getByTestId('verdict')).toHaveAttribute('data-verdict', 'hard');
	await expect(page.getByTestId('verdict')).toContainText(STR['L-27'].hard);
});

test('S20 : test des mots-clés stop, go, annule', async ({ page }) => {
	await page.goto('/test-voix');
	await page.getByTestId('begin').tap();
	await countTo(page, 20);
	await say(page, NUMBERS.join(' '), true);
	await page.getByTestId('test-keywords').tap();
	await expect(page.getByTestId('kw-stop')).toHaveAttribute('aria-current', 'step');
	// The word to say is on screen without scrolling; the results step aside.
	await expect(page.getByTestId('kw-now')).toBeInViewport();
	await expect(page.getByTestId('kw-now')).toHaveText('Dis « stop »');
	await expect(page.getByTestId('learned-list')).toHaveCount(0);
	await page.screenshot({ path: 'C:/Users/Alex/.claude/jobs/bd7506b7/tmp/hold/kw.png' });
	await say(page, 'stop', true);
	await expect(page.getByTestId('kw-stop')).toHaveAttribute('data-done', 'true');
	await page.waitForTimeout(900); // keyword cooldown
	await say(page, 'go', true);
	await expect(page.getByTestId('kw-go')).toHaveAttribute('data-done', 'true');
	await page.waitForTimeout(900);
	await say(page, 'annule', true);
	await expect(page.getByTestId('kw-undo')).toHaveAttribute('data-done', 'true');
	await expect(page.getByTestId('keywords-done')).toBeVisible();
});
