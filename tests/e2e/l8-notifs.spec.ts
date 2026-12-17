import { expect, test, type Page } from '@playwright/test';
import { doSet, done, laterMic, watch } from './seance-helpers';

test.use({ hasTouch: true });

interface Win {
	__answer: NotificationPermission;
	__shown: { title: string; body: string; tag: string; closed: boolean; data: { url: string } }[];
	__ps: string[];
	__vis: 'visible' | 'hidden';
	__asked: number;
}

/** Stubs Notification, showNotification, getNotifications and periodicSync before the app loads. */
async function stub(page: Page, opts: { periodicSync?: boolean } = {}) {
	await page.addInitScript((withSync) => {
		const w = window as unknown as Win & Record<string, unknown>;
		w.__answer = 'granted';
		w.__shown = [];
		w.__ps = [];
		w.__asked = 0;
		w.__vis = 'visible';
		class N {
			static permission: NotificationPermission = (localStorage.getItem('e2e.perm') ??
				'default') as NotificationPermission;
			static async requestPermission() {
				w.__asked++;
				N.permission = w.__answer;
				localStorage.setItem('e2e.perm', N.permission);
				return N.permission;
			}
		}
		w.Notification = N;
		const proto = ServiceWorkerRegistration.prototype as unknown as Record<string, unknown>;
		proto.showNotification = async function (
			title: string,
			o: { body: string; tag: string; data: { url: string } }
		) {
			w.__shown.push({ title, body: o.body, tag: o.tag, closed: false, data: o.data });
		};
		proto.getNotifications = async function (f: { tag: string }) {
			return w.__shown
				.filter((n) => n.tag === f.tag && !n.closed)
				.map((n) => ({ close: () => (n.closed = true) }));
		};
		if (!withSync) delete proto.periodicSync;
		if (withSync)
			Object.defineProperty(ServiceWorkerRegistration.prototype, 'periodicSync', {
				configurable: true,
				get: () => ({
					register: async (tag: string, o: { minInterval: number }) => {
						w.__ps.push(`register:${tag}:${o.minInterval}`);
					},
					unregister: async (tag: string) => {
						w.__ps.push(`unregister:${tag}`);
					}
				})
			});
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => w.__vis });
		Object.defineProperty(document, 'hidden', {
			configurable: true,
			get: () => w.__vis === 'hidden'
		});
	}, opts.periodicSync ?? true);
}

const setVisibility = (page: Page, v: 'visible' | 'hidden') =>
	page.evaluate((state) => {
		(window as unknown as Win).__vis = state;
		document.dispatchEvent(new Event('visibilitychange'));
	}, v);
const shown = (page: Page) => page.evaluate(() => (window as unknown as Win).__shown);

async function openEngagement(page: Page) {
	await page.goto('/reglages');
	await page.getByTestId('group-engagement-summary').click();
}

test('Rappels : feuille, Autoriser garde Oui et inscrit la synchronisation périodique', async ({
	page
}) => {
	const { errors } = watch(page);
	await stub(page);
	await openEngagement(page);
	const sw = page.getByTestId('set-engagement.reminders');
	await expect(sw).toHaveAttribute('aria-checked', 'false');
	await expect(sw).toContainText(
		'Vers 18 h 30 (ajusté après quelques séances) · au plus 1 par jour'
	);
	await sw.click();
	const sheet = page.getByTestId('notify-sheet');
	await expect(sheet).toContainText(
		'Au plus un rappel par jour, vers 18 h 30, les jours prévus. Jamais la nuit.'
	);
	expect(await page.evaluate(() => (window as unknown as Win).__asked)).toBe(0);
	await page.getByTestId('notify-allow').click();
	await expect(sw).toHaveAttribute('aria-checked', 'true');
	await expect
		.poll(() => page.evaluate(() => (window as unknown as Win).__ps), { timeout: 15_000 })
		.toContain('register:helio-reminder:21600000');
	// turning it off unregisters
	await sw.click();
	await expect(sw).toHaveAttribute('aria-checked', 'false');
	await expect
		.poll(() => page.evaluate(() => (window as unknown as Win).__ps), { timeout: 15_000 })
		.toContain('unregister:helio-reminder');
	expect(errors).toEqual([]);
});

test('Rappels : « Plus tard » laisse l’interrupteur sur Non, sans demander l’autorisation', async ({
	page
}) => {
	await stub(page);
	await openEngagement(page);
	const sw = page.getByTestId('set-engagement.reminders');
	await sw.click();
	await expect(page.getByTestId('notify-sheet')).toBeVisible();
	await page.getByTestId('notify-later').click();
	await expect(sw).toHaveAttribute('aria-checked', 'false');
	expect(await page.evaluate(() => (window as unknown as Win).__asked)).toBe(0);
});

test('Rappels : un refus remet Non et affiche le toast', async ({ page }) => {
	await stub(page);
	await openEngagement(page);
	await page.evaluate(() => ((window as unknown as Win).__answer = 'denied'));
	const sw = page.getByTestId('set-engagement.reminders');
	await sw.click();
	await page.getByTestId('notify-allow').click();
	await expect(page.getByTestId('toast')).toContainText(
		'Notifications bloquées. Réactive-les dans Android › Applis › Helio › Notifications.'
	);
	await expect(sw).toHaveAttribute('aria-checked', 'false');
});

test('Rappels : sans synchronisation périodique, interrupteur désactivé et sous-ligne « installé »', async ({
	page
}) => {
	await stub(page, { periodicSync: false });
	await openEngagement(page);
	const sw = page.getByTestId('set-engagement.reminders');
	await expect(sw).toBeDisabled();
	await expect(sw).toContainText('Les rappels demandent Helio installé sur l’écran d’accueil.');
});

test('Prévenir en arrière-plan : sous-ligne, feuille et fin de repos en arrière-plan', async ({
	page
}) => {
	const { errors } = watch(page);
	await stub(page);
	await page.goto('/reglages');
	await page.getByTestId('group-seance-summary').click();
	const sw = page.getByTestId('set-session.notify');
	await expect(sw).toHaveAttribute('aria-checked', 'false');
	await expect(sw).toContainText('Fin du repos et séance en pause, si tu changes d’appli.');
	await sw.click();
	await expect(page.getByTestId('notify-sheet')).toContainText(
		'Helio te prévient à la fin du repos si tu changes d’appli.'
	);
	await page.getByTestId('notify-allow').click();
	await expect(sw).toHaveAttribute('aria-checked', 'true');

	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await laterMic(page);
	await page.goto('/seance?plan=compact');
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await done(page).click();
	await expect(page.getByTestId('rest-timer')).toBeVisible();

	// visible: nothing
	await page.clock.runFor(1000);
	expect(await shown(page)).toEqual([]);

	await setVisibility(page, 'hidden');
	await page.clock.runFor(200_000);
	await expect
		.poll(async () => (await shown(page)).find((n) => n.tag === 'rest'))
		.toMatchObject({ title: 'Repos terminé', data: { url: '/seance' } });
	const rest = (await shown(page)).find((n) => n.tag === 'rest');
	expect(rest?.body).toMatch(/^Série 2 sur 3 · Pompes · /);

	// back in the foreground: closed
	await setVisibility(page, 'visible');
	await expect
		.poll(async () => (await shown(page)).find((n) => n.tag === 'rest')?.closed)
		.toBe(true);
	expect(errors).toEqual([]);
});

test('Séance laissée 15 min en arrière-plan : « Séance en pause », une seule fois', async ({
	page
}) => {
	await stub(page);
	await page.goto('/reglages');
	await page.getByTestId('group-seance-summary').click();
	await page.getByTestId('set-session.notify').click();
	await page.getByTestId('notify-allow').click();
	await expect(page.getByTestId('set-session.notify')).toHaveAttribute('aria-checked', 'true');

	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await laterMic(page);
	await page.goto('/seance?plan=compact');
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await doSet(page);
	await setVisibility(page, 'hidden');
	await page.clock.runFor(14 * 60_000);
	expect((await shown(page)).filter((n) => n.tag === 'paused')).toHaveLength(0);
	await page.clock.runFor(2 * 60_000);
	await expect
		.poll(async () => (await shown(page)).filter((n) => n.tag === 'paused'))
		.toHaveLength(1);
	const paused = (await shown(page)).find((n) => n.tag === 'paused');
	expect(paused).toMatchObject({ title: 'Séance en pause' });
	expect(paused?.body).toMatch(/ · tout est gardé, reprends quand tu veux\.$/);
	await page.clock.runFor(30 * 60_000);
	expect((await shown(page)).filter((n) => n.tag === 'paused')).toHaveLength(1);
});

test('Réglage coupé : rien en arrière-plan', async ({ page }) => {
	await stub(page);
	await page.clock.install({ time: new Date('2026-12-15T18:00:00') });
	await laterMic(page);
	await page.goto('/seance?plan=compact');
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	await done(page).click();
	await setVisibility(page, 'hidden');
	await page.clock.runFor(30 * 60_000);
	expect(await shown(page)).toEqual([]);
});
