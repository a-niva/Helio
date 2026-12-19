import { expect, test, type Page } from '@playwright/test';
import { doSet, done, journal, laterMic, watch } from './seance-helpers';
import { updatableOrigin } from './helpers-l15.mjs';

/** Waits for the service worker to be active and controlling this page. */
async function controlled(page: Page) {
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller)
			await new Promise<void>((r) =>
				navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true })
			);
	});
}

test('manifest servi et valide', async ({ page, request }) => {
	await page.goto('/');
	const href = await page.locator('link[rel="manifest"]').getAttribute('href');
	expect(href).toBe('/manifest.webmanifest');
	const res = await request.get('/manifest.webmanifest');
	expect(res.ok()).toBe(true);
	const m = await res.json();
	// Manifest URLs are relative (base-path agnostic): resolve them against the manifest URL.
	const abs = (u: string) => new URL(u, res.url()).pathname;
	expect(m.name).toBe('Helio');
	expect(m.display).toBe('standalone');
	expect(abs(m.start_url)).toBe('/');
	expect(m.background_color).toBe('#000000');
	expect(m.theme_color).toBe('#000000');
	const sizes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`);
	expect(sizes).toEqual(expect.arrayContaining(['192x192:any', '512x512:any', '512x512:maskable']));
	for (const icon of m.icons) expect((await request.get(abs(icon.src))).ok()).toBe(true);
	expect(m.shortcuts[0].name).toBe('Aujourd’hui');
	expect(abs(m.shortcuts[0].url)).toBe('/aujourdhui');
});

test('le service worker s’enregistre et précache l’application', async ({ page }) => {
	const { errors } = watch(page);
	await page.goto('/');
	await controlled(page);
	const cached = await page.evaluate(async () => {
		const names = await caches.keys();
		const urls: string[] = [];
		for (const n of names) urls.push(...(await (await caches.open(n)).keys()).map((r) => r.url));
		return urls;
	});
	expect(cached.some((u) => new URL(u).pathname === '/')).toBe(true);
	expect(cached.some((u) => u.endsWith('.woff2'))).toBe(true);
	expect(cached.some((u) => u.includes('/models/'))).toBe(false);
	expect(errors).toEqual([]);
});

test('séance complète au tap hors ligne', async ({ page, context }) => {
	const { errors } = watch(page);
	await laterMic(page);
	await page.goto('/');
	await controlled(page);
	await context.setOffline(true);
	await page.goto('/seance?plan=compact');
	await page.getByTestId('start-demo').click();
	await expect(page.getByTestId('set-hand')).toBeVisible();
	for (let i = 0; i < 9; i++) {
		if (i < 8) await doSet(page);
		else {
			await done(page).click();
			const side = page.getByTestId('side-go');
			if (await side.isVisible().catch(() => false)) {
				await side.click();
				await done(page).click();
			}
		}
	}
	await expect(page).toHaveURL(/\/seance\/bilan$/);
	await page.getByTestId('feel-ok').click();
	await page.getByTestId('bilan-finish').click();
	await expect(page).toHaveURL(/\/(onboarding|aujourdhui)$/, { timeout: 10_000 });
	expect(await journal(page, 'SessionEnded')).toHaveLength(1);
	// The shell still loads from the cache when offline.
	await page.reload();
	await expect(page.locator('body')).toContainText(/Étape 1 sur 5|Aujourd/i);
	expect(errors.filter((e) => !/Failed to load resource|net::ERR/.test(e))).toEqual([]);
});

async function waitWaiting(page: Page) {
	await page.evaluate(async () => {
		const reg = await navigator.serviceWorker.ready;
		await reg.update();
		for (let i = 0; i < 100 && !reg.waiting; i++) await new Promise((r) => setTimeout(r, 100));
		if (!reg.waiting) throw new Error('no waiting worker');
	});
}

test('mise à jour jamais proposée pendant une séance', async ({ page, baseURL }) => {
	const app = await updatableOrigin(baseURL!);
	try {
		await laterMic(page);
		await page.goto(app.origin + '/');
		await controlled(page);
		await page.goto(app.origin + '/seance?plan=compact');
		await page.getByTestId('start-demo').click();
		await expect(page.getByTestId('set-hand')).toBeVisible();
		app.publish();
		await waitWaiting(page);
		await page.waitForTimeout(500);
		await expect(page.getByTestId('pwa-update')).toHaveCount(0);
		// Still hidden on a calm screen while the session is running (journal has no end).
		await page.goto(app.origin + '/aujourdhui');
		await page.waitForTimeout(800);
		await expect(page.getByTestId('pwa-update')).toHaveCount(0);
	} finally {
		app.close();
	}
});

test('mise à jour proposée sur un écran calme, sans séance', async ({ page, baseURL }) => {
	const app = await updatableOrigin(baseURL!);
	try {
		await page.goto(app.origin + '/');
		await controlled(page);
		app.publish();
		await waitWaiting(page);
		await expect(page.getByTestId('pwa-update')).toContainText('Nouvelle version prête.');
		await page.getByRole('button', { name: 'Mettre à jour' }).click();
		await page.waitForEvent('load');
		await expect(page.getByTestId('pwa-update')).toHaveCount(0);
	} finally {
		app.close();
	}
});
