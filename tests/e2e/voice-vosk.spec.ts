import { chromium, expect, test, type Browser, type Page } from '@playwright/test';
import {
	ensureFixtures,
	modelPresent,
	readOnsets,
	startPreview,
	wavPath
} from '../fixtures/audio/helpers.mjs';

let BASE = '';
let stopServer: (() => void) | null = null;

test.skip(!modelPresent(), 'Vosk model absent: run `node scripts/fetch-vosk-model.mjs`');

test.beforeAll(async () => {
	test.setTimeout(300_000);
	if (!ensureFixtures())
		test.skip(true, 'Cannot synthesize WAV fixtures (Windows speech required)');
	const srv = await startPreview();
	BASE = srv.base;
	stopServer = srv.stop;
});

test.afterAll(() => stopServer?.());

async function open(wav: string): Promise<{ browser: Browser; page: Page }> {
	const browser = await chromium.launch({
		channel: 'msedge',
		args: [
			'--use-fake-ui-for-media-stream',
			'--use-fake-device-for-media-stream',
			`--use-file-for-fake-audio-capture=${wavPath(wav)}%noloop`
		]
	});
	const context = await browser.newContext({
		permissions: ['microphone'],
		viewport: { width: 390, height: 844 }
	});
	const page = await context.newPage();
	await context.addInitScript(() => localStorage.setItem('helio.dev', '1'));
	await page.goto(`${BASE}/dev/voix`);
	await page.getByTestId('engine-select').selectOption('vosk');
	if ((await page.getByTestId('model-state').getAttribute('data-status')) !== 'ready') {
		await page.getByRole('button', { name: 'Télécharger le modèle' }).click();
		await expect(page.getByTestId('model-state')).toHaveAttribute('data-status', 'ready', {
			timeout: 120_000
		});
	}
	return { browser, page };
}

async function run(page: Page) {
	await page.getByRole('button', { name: 'Démarrer' }).click();
	await expect(page.getByTestId('status')).toHaveAttribute('data-status', 'listening', {
		timeout: 90_000
	});
	await page.getByRole('button', { name: 'Série' }).click();
}

/** Intent time minus word onset (audio start ~ moment the engine reported listening), per number. */
async function lags(page: Page, wav: string) {
	const onsets = readOnsets(wav);
	const list = page.getByTestId('intents');
	const listenAt = Number(await list.getAttribute('data-listen-at'));
	const items = await list
		.locator('li')
		.evaluateAll((els) =>
			els.map((e) => ({ text: e.textContent ?? '', at: Number(e.getAttribute('data-at')) }))
		);
	const out: number[] = [];
	for (const it of items) {
		const m = /^count (\d+)/.exec(it.text);
		if (m) out.push(Math.round(it.at - listenAt - onsets[Number(m[1]) - 1].startS * 1000));
	}
	return out;
}

async function intents(page: Page) {
	return page.getByTestId('intents').locator('li').allTextContents();
}

for (const [name, wav] of [
	['slow (0.7 s between numbers)', 'count-slow.wav'],
	['fast (0.33 s between numbers)', 'count-fast.wav']
] as const) {
	test(`Vosk counts 1 to 10 and validates on "stop": ${name}`, async () => {
		test.setTimeout(240_000);
		const { browser, page } = await open(wav);
		try {
			await run(page);
			await expect(page.getByTestId('validates')).toHaveText('1', { timeout: 60_000 });
			const list = await intents(page);
			const counted = list.filter((l) => l.startsWith('count')).map((l) => l.split(' ')[1]);
			const latency = await page.getByTestId('latency').textContent();
			const heard = await page.getByTestId('voice-log').locator('li').allTextContents();
			console.log(`[${name}] intents: ${list.join(' | ')}`);
			const lag = await lags(page, wav);
			const med = [...lag].sort((a, b) => a - b)[Math.floor(lag.length / 2)];
			console.log(`[${name}] controller latency (new text -> intent), median: ${latency} ms`);
			console.log(`[${name}] intent minus word onset (ms): ${lag.join(', ')} ; median ${med}`);
			console.log(`[${name}] log (newest first): ${heard.slice(0, 40).join(' || ')}`);
			// The counter reaches 10 (missing numbers are filled), and one validation was emitted.
			await expect(page.getByTestId('live').getByRole('status')).toHaveAttribute(
				'aria-label',
				/^10 répétitions/
			);
			expect(counted.at(-1)).toBe('10');
			expect(list.filter((l) => l.startsWith('validate'))).toHaveLength(1);
			expect(await page.getByTestId('restarts').textContent()).toBe('0');
		} finally {
			await browser.close();
		}
	});
}

test('Vosk on out-of-grammar English speech: no validate at count 0, no correct', async () => {
	test.setTimeout(240_000);
	const { browser, page } = await open('noise-en.wav');
	try {
		await run(page);
		await page.waitForTimeout(16_000);
		const list = await intents(page);
		const log = await page.getByTestId('voice-log').locator('li').allTextContents();
		console.log(`[noise] intents: ${JSON.stringify(list)}`);
		console.log(`[noise] log (newest first): ${log.join(' || ')}`);
		// Pilot decision: "stop" needs a counted rep and a correction needs "non". Measured: the
		// closed grammar can still hear "trois deux" in English speech, so one validate after such a
		// stray count remains possible; it must never come first, and nothing may correct.
		const firstValidate = list.findIndex((l) => l.startsWith('validate'));
		if (firstValidate >= 0)
			expect(list.slice(0, firstValidate).some((l) => l.startsWith('count'))).toBe(true);
		expect(list.filter((l) => l.startsWith('correct'))).toHaveLength(0);
		expect(list.length).toBeLessThanOrEqual(6);
	} finally {
		await browser.close();
	}
});
