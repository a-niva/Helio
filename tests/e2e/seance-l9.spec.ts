import { expect, test, type Page } from '@playwright/test';
import { fmt, STR } from '../../src/lib/ui/strings.fr';
import { holdPress, journal, noOverflow, watch, moveToTop, finishSet } from './seance-helpers';

type Hooks = {
	__helioFakeVoice?: {
		emit(text: string, final?: boolean): void;
		engine: { fail(c: string): void };
	};
	__helioFakePosture?: { set(p: 'hand' | 'posed'): void };
	__osc?: number;
};
declare global {
	// eslint-disable-next-line @typescript-eslint/no-empty-object-type
	interface Window extends Hooks {}
}

const NOW = new Date('2026-12-15T18:00:00');

async function boot(
	page: Page,
	opts: { clock?: boolean; mic?: 'granted' | 'later' | 'ask'; full?: boolean } = {}
) {
	await page.addInitScript(() => {
		(window as unknown as Record<string, unknown>).__HELIO_E2E__ = true;
		window.__osc = 0;
		const proto = globalThis.AudioContext?.prototype;
		if (proto) {
			const orig = proto.createOscillator;
			proto.createOscillator = function (this: AudioContext) {
				window.__osc = (window.__osc ?? 0) + 1;
				return orig.call(this);
			};
		}
	});
	const mic = opts.mic ?? 'granted';
	if (mic !== 'ask') {
		await page.addInitScript((m) => localStorage.setItem('helio.mic', m), mic);
	}
	if (opts.clock) {
		await page.clock.install({ time: NOW });
		await page.clock.pauseAt(new Date('2026-12-15T18:00:05'));
	}
	await page.goto(opts.full ? '/seance?plan=full' : '/seance?plan=compact');
	await page.getByTestId('start-demo').click();
}

const say = (page: Page, text: string, final = false) =>
	page.evaluate(
		([t, f]) => window.__helioFakeVoice!.emit(t as string, f as boolean),
		[text, final]
	);

async function posed(page: Page) {
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture && !!window.__helioFakeVoice);
	await page.getByTestId('set-start').click();
	await page.evaluate(() => window.__helioFakePosture!.set('posed'));
	await expect(page.getByTestId('set-posed')).toBeVisible();
}

const counter = (page: Page) => page.getByTestId('counter');
const zone = (page: Page) => page.getByTestId('set-posed');

test('9-1 poser le téléphone : S05 avec compteur de 240 px et colonne', async ({ page }) => {
	const { errors } = watch(page);
	await boot(page);
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture);
	await page.getByTestId('set-start').click();
	const t0 = Date.now();
	await page.evaluate(() => window.__helioFakePosture!.set('posed'));
	await expect(zone(page)).toBeVisible({ timeout: 600 });
	expect(Date.now() - t0).toBeLessThan(1000);
	await expect(page.getByTestId('rep-column')).toBeVisible();
	await expect(page.getByTestId('rep-column')).toHaveAttribute('data-fill', '0.8'); // 12 prévu of 15
	const size = await counter(page).evaluate((el) => getComputedStyle(el).fontSize);
	// 240 px, capped at 50 cqi of the 390 px viewport minus the 2 x 16 px padding (179 px)
	expect(size).toBe('179px');
	// reprendre le téléphone ramène à S04
	await page.waitForTimeout(4300);
	await page.evaluate(() => window.__helioFakePosture!.set('hand'));
	await expect(page.getByTestId('set-hand')).toBeVisible();
	expect(errors).toEqual([]);
});

test('9-2 à 9-5 appui maintenu : verrou de 1,5 s, 200 ms, 300 ms, et ±', async ({ page }) => {
	await boot(page, { clock: true });
	await posed(page);

	// 9-2 : appui de 400 ms juste après la bascule
	await holdPress(page, zone(page), { ms: 400, clock: true });
	await expect(zone(page)).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(0);

	await page.clock.runFor(1600);
	// 9-3 : 200 ms
	await holdPress(page, zone(page), { ms: 200, clock: true });
	await expect(zone(page)).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(0);

	// 9-5 : + ne valide rien
	await page.getByTestId('posed-plus').click();
	await expect(counter(page)).toContainText('13');
	await expect(zone(page)).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(0);

	// 9-4 : 300 ms valident ; ligne posée de 64 px
	await holdPress(page, zone(page), { ms: 350, clock: true });
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	const box = await page.getByTestId('notice-line').boundingBox();
	expect(Math.round(box!.height)).toBe(64);
	await expect(page.getByTestId('notice-line')).toContainText(/Série 1/);
	expect((await journal(page, 'SetLogged'))[0].payload.result).toMatchObject({ reps: 13 });
});

test('9-6 à 9-8 comptage, nombre ignoré, dépassement, aucun son', async ({ page }) => {
	await boot(page);
	await posed(page);
	// un tap pour débloquer l'audio, puis la mesure démarre
	const osc0 = await page.evaluate(() => window.__osc);

	await say(page, 'un deux trois');
	await say(page, 'un deux trois quatre cinq six huit');
	await expect(counter(page)).toContainText('8');
	// the column fills count / top of the range (8 of 15), drawn with a scaleY from the bottom
	const column = page.getByTestId('rep-column');
	expect(Number(await column.getAttribute('data-fill'))).toBeCloseTo(8 / 15, 2);
	const fill = await column
		.locator('.rcol-fill')
		.evaluate((el) => (el as HTMLElement).style.transform);
	expect(parseFloat(fill.replace('scaleY(', ''))).toBeCloseTo(8 / 15, 2);

	// 9-7 : « cette » vaut 7, on attend 9
	await say(page, 'un deux trois quatre cinq six huit cette');
	await expect(counter(page)).toContainText('8');

	// 9-8 : au-delà de 15
	await say(
		page,
		'un deux trois quatre cinq six huit neuf dix onze douze treize quatorze quinze seize'
	);
	await expect(counter(page)).toHaveAttribute('data-state', 'over');
	await expect(page.getByTestId('rep-column')).toHaveAttribute('data-over', 'true');
	// one signal of two notes for the first rep heard, nothing for the others
	expect(await page.evaluate(() => window.__osc)).toBe(osc0! + 2);

	// L5-5 : un nombre lointain s'affiche 1 s à côté du compteur, sans le déplacer
	await say(page, 'quarante', true);
	await expect(page.getByTestId('rejected-number')).toBeVisible();
	await expect(counter(page)).toContainText('16');
	await page.waitForTimeout(300);
	await page.screenshot({ path: 'test-results/rejected-number.png' });
});

test('compteur à jour dans la même image que l’intention (moins de 16 ms)', async ({ page }) => {
	await boot(page);
	await posed(page);
	const ms = await page.evaluate(async () => {
		const t0 = performance.now();
		window.__helioFakeVoice!.emit('un');
		await Promise.resolve();
		await new Promise((r) => setTimeout(r, 0));
		const txt = document.querySelector('[data-testid="counter"]')?.textContent?.trim();
		return txt === '1' ? performance.now() - t0 : -1;
	});
	expect(ms).toBeGreaterThanOrEqual(0);
	expect(ms).toBeLessThan(16);
});

test('9-9 à 9-11 stop, correction « non onze », go', async ({ page }) => {
	await boot(page, { clock: true });
	await posed(page);
	await page.clock.runFor(1600);
	await say(page, 'un deux trois quatre cinq six sept huit neuf dix onze douze');
	await say(page, 'un deux trois quatre cinq six sept huit neuf dix onze douze stop', true);
	// 9-9 : L-07, puis repos posé
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	await expect(page.getByTestId('voice-footer')).toContainText(fmt(STR['L-07'], { reps: 12 }));
	await expect(page.getByTestId('rest-timer')).toBeVisible();
	await page.clock.runFor(1100);
	await expect(page.getByTestId('voice-footer')).not.toContainText('STOP · 12');
	await expect(page.getByTestId('correction-hint')).toContainText(fmt(STR['L-09'], { reps: 12 }));

	// 9-10 : « non onze »
	await page.clock.runFor(3000);
	await say(page, 'non onze', true);
	await expect(page.getByTestId('correction-hint')).toContainText(fmt(STR['L-09'], { reps: 11 }));
	expect((await journal(page, 'SetCorrected'))[0].payload.patch).toMatchObject({ reps: 11 });
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	await page.clock.runFor(7000);
	await expect(page.getByTestId('correction-hint')).toHaveCount(0);

	// 9-11 : go passe le repos
	await say(page, 'go', true);
	await expect(zone(page)).toBeVisible();
	await expect(counter(page)).toHaveAttribute('data-state', 'ghost');
	await expect(counter(page)).toContainText('objectif');
});

test('séance de 4 séries à la voix : nombre manqué, correction, annulation', async ({ page }) => {
	const { errors } = watch(page);
	await boot(page, { clock: true });
	await posed(page);
	await page.clock.runFor(1600);

	const upTo = (n: number, skip: number[] = []) =>
		[
			'un',
			'deux',
			'trois',
			'quatre',
			'cinq',
			'six',
			'sept',
			'huit',
			'neuf',
			'dix',
			'onze',
			'douze',
			'treize',
			'quatorze'
		]
			.slice(0, n)
			.filter((_, i) => !skip.includes(i + 1))
			.join(' ');
	const finish = async (text: string) => {
		await say(page, text);
		await say(page, `${text} stop`, true);
		await expect(page.getByTestId('rest-posed')).toBeVisible();
	};
	const next = async () => {
		await page.clock.runFor(10_500);
		await say(page, 'go', true);
		await expect(zone(page)).toBeVisible();
		await page.clock.runFor(1000); // past the keyword cooldown
	};

	// série 1 : 12 reps comptées
	await finish(upTo(12));
	await next();
	// série 2 : le « sept » est manqué, comblé
	await finish(upTo(12, [7]));
	await next();
	// série 3 : 12 puis « non onze »
	await finish(upTo(12));
	await page.clock.runFor(2000);
	await say(page, 'non onze', true);
	await expect(page.getByTestId('correction-hint')).toContainText(fmt(STR['L-09'], { reps: 11 }));
	// Next is the goblet squat: « Ensuite : Squat gobelet » is said 12 s into the rest, and a « go »
	// heard over it may be its own echo (« gobelet »), so it waits for the end of the announcement.
	await page.clock.runFor(8000);
	await next();
	// série 4 : 10 puis « annule », on recompte jusqu'à 14
	await finish(upTo(10));
	await page.clock.runFor(2000);
	await say(page, 'annule', true);
	await expect(zone(page)).toBeVisible();
	await expect(counter(page)).toContainText('10');
	await page.clock.runFor(1000); // past the keyword cooldown
	await say(page, upTo(14));
	await say(page, `${upTo(14)} stop`, true);
	await expect(page.getByTestId('rest-posed')).toBeVisible();

	const logged = await journal(page, 'SetLogged');
	expect(logged).toHaveLength(5);
	expect(logged.map((e) => (e.payload.result as { reps: number }).reps)).toEqual([
		12, 12, 12, 10, 14
	]);
	expect(logged[1].payload.voiceFilled).toEqual([7]);
	expect(logged.every((e) => e.payload.channel === 'voice_counted')).toBe(true);
	expect(await journal(page, 'SetUndone')).toHaveLength(1);
	const fixed = await journal(page, 'SetCorrected');
	expect(fixed).toHaveLength(1);
	expect(fixed[0].payload.patch).toMatchObject({ reps: 11 });
	expect(errors).toEqual([]);
});

test('9-12 et 9-13 coupure et retour du réseau', async ({ page }) => {
	await boot(page, { clock: true });
	await posed(page);
	await page.clock.runFor(1600);
	await say(page, 'un deux trois');
	await page.evaluate(() => window.__helioFakeVoice!.engine.fail('network'));
	// A banner on its way out (exit transition, frozen by the fake clock) is inert: ignore it.
	const banner = page.locator('[data-testid="voice-banner"]:not([inert])');
	await expect(banner).toContainText(STR['L-12']);
	await expect(page.getByTestId('voice-footer')).toContainText(/voix coupée/i);
	// l'appui maintenu valide toujours
	await holdPress(page, zone(page), { ms: 350, clock: true });
	await expect(page.getByTestId('rest-posed')).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(1);

	// 9-13
	await page.evaluate(() => window.dispatchEvent(new Event('online')));
	await expect(banner).toContainText(STR['L-13']);
	await page.clock.runFor(2100);
	await expect(banner).toHaveCount(0);
});

test('9-14 pré-permission avant la première série ; « Plus tard » ne redemande jamais', async ({
	page
}) => {
	await boot(page, { mic: 'ask' });
	await expect(page.getByTestId('mic-preprompt')).toBeVisible();
	await expect(page.getByTestId('mic-preprompt')).toContainText(STR['L-01']);
	await expect(page.getByTestId('mic-preprompt')).toContainText(STR['L-02']);
	await expect(page.getByTestId('set-hand')).toHaveCount(0);
	await page.getByTestId('mic-later').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	// la voix n'a pas démarré
	expect(await page.evaluate(() => !!window.__helioFakeVoice)).toBe(false);
	await finishSet(page);
	await page.getByTestId('rest-skip').click();
	await expect(page.getByTestId('set-posed')).toBeVisible();
	await expect(page.getByTestId('mic-preprompt')).toHaveCount(0);
	await page.reload();
	await expect(page.getByTestId('mic-preprompt')).toHaveCount(0);
});

test('9-14 bis « Activer le micro » démarre la voix', async ({ page }) => {
	await boot(page, { mic: 'ask' });
	await page.getByTestId('mic-accept').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakeVoice);
	await expect(page.getByTestId('voice-state')).toHaveAttribute('data-state', 'listening');
});

test('9-15 consigne L-05 au premier usage seulement', async ({ page }) => {
	await boot(page);
	await posed(page);
	await expect(page.getByTestId('first-hint')).toContainText(STR['L-05']);
	await say(page, 'un');
	await expect(page.getByTestId('first-hint')).toHaveCount(0);
	await page.reload();
	// already started before the reload: straight back on the big counter
	await expect(zone(page)).toBeVisible();
	await page.waitForFunction(() => !!window.__helioFakePosture);
	await page.evaluate(() => window.__helioFakePosture!.set('posed'));
	await expect(zone(page)).toBeVisible();
	await expect(page.getByTestId('first-hint')).toHaveCount(0);
});

test('9-16 glisser vers le bas : aucun effet', async ({ page }) => {
	await boot(page, { clock: true });
	await posed(page);
	await page.clock.runFor(1600);
	await page.mouse.move(195, 300);
	await page.mouse.down();
	await page.mouse.move(195, 700, { steps: 8 });
	await page.clock.runFor(500);
	await page.mouse.up();
	await expect(zone(page)).toBeVisible();
	expect(await journal(page, 'SetLogged')).toHaveLength(0);
	expect(await journal(page, 'SetUndone')).toHaveLength(0);
});

test('Mode posé du menu ⋯, puis retour en main', async ({ page }) => {
	await boot(page);
	await page.getByTestId('set-start').click();
	await page.getByTestId('hand-mode').click();
	await page.getByTestId('more').click();
	await page.getByTestId('posed-mode').click();
	await expect(zone(page)).toBeVisible();
	await page.getByTestId('hand-mode').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
});

test('E07-01 isométrique : « go », décompte, « stop » à la voix', async ({ page }) => {
	await boot(page, { clock: true, full: true });
	await page.waitForFunction(() => !!window.__helioFakeVoice);
	// aller à la planche via le plan de séance
	await page.getByTestId('pause').click();
	await page.getByTestId('pause-plan').click();
	await moveToTop(page, 'Planche');
	await page
		.getByTestId('pause-resume')
		.click()
		.catch(() => undefined);
	await expect(page.getByTestId('hold-screen')).toBeVisible();
	await say(page, 'go', true);
	await expect(page.getByTestId('hold-countdown')).toHaveText('3');
	await page.clock.runFor(3200);
	await page.clock.runFor(10_000);
	await say(page, 'stop', true);
	await expect(page.getByTestId('rest-posed').or(page.getByTestId('rest-hand'))).toBeVisible();
	const sets = await journal(page, 'SetLogged');
	expect(sets).toHaveLength(1);
	expect((sets[0].payload.result as { holdS: number }).holdS).toBeGreaterThanOrEqual(9);
});

/** R2: the giant digits stay inside the screen at 360 and 412 px (no horizontal clipping). */
async function insideScreen(page: Page, selector: string) {
	const r = await page
		.locator(selector)
		.first()
		.evaluate((el) => {
			const b = el.getBoundingClientRect();
			return {
				l: b.left,
				r: b.right,
				w: window.innerWidth,
				sw: document.documentElement.scrollWidth
			};
		});
	expect(r.l).toBeGreaterThanOrEqual(0);
	expect(r.r).toBeLessThanOrEqual(r.w);
	expect(r.sw).toBeLessThanOrEqual(r.w);
}

for (const width of [360, 412]) {
	test(`R2-1 chiffres géants dans l’écran à ${width} px (S05, S07P)`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await boot(page, { clock: true });
		await posed(page);
		await page.clock.runFor(1600);
		await expect(counter(page)).toHaveText('12 objectif');
		await insideScreen(page, '[data-testid="counter"] .n');
		await say(page, 'un deux trois quatre cinq six sept huit');
		await expect(counter(page)).toHaveText('8');
		await insideScreen(page, '[data-testid="counter"] .n');
		await say(page, 'quatorze', true);
		await expect(page.getByTestId('rejected-number')).toHaveText(/14\s\?/);
		await insideScreen(page, '[data-testid="rejected-number"]');
		await noOverflow(page, 'set-posed');
		await expect(counter(page)).toHaveText('8');
		await page.clock.runFor(1200);
		await expect(page.getByTestId('rejected-number')).toHaveCount(0);
		await say(page, 'un deux trois quatre cinq six sept huit stop', true);
		await expect(page.getByTestId('rest-posed')).toBeVisible();
		await insideScreen(page, '[data-testid="rest-timer"] .time');
		await noOverflow(page, 'rest-posed');
	});
}
