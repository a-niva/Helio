#!/usr/bin/env node
/**
 * Quick screenshots of every screen, sized for reading by an LLM (fictional data only).
 *
 *   npm run build && node scripts/shots.mjs
 *
 * Output (git-ignored): refonte/captures/llm/NN-name.jpg (360x780) and planche-N.jpg (6 per sheet).
 * Read the planches first. Image tokens follow pixel size, not file format.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { DATASETS } from './design-fixtures/index.mjs';
import { EQUIPMENT } from './design-fixtures/common.mjs';

const OUT = path.resolve('refonte/captures/llm');
const NOW = new Date('2026-12-14T10:00:00');
// the fictional datasets own no barbell: added for the bar screens
const BARBELL = {
	id: 'shots-barbell',
	at: NOW.getTime() - 1000,
	v: 1,
	type: 'EquipmentChanged',
	payload: {
		equipment: {
			items: [
				...EQUIPMENT.items,
				{
					kind: 'barbell',
					barKg: 20,
					plates: [10, 5, 2.5, 1.25].map((kg) => ({ kg, count: 2 }))
				}
			]
		}
	}
};
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const server = await preview({ preview: { port: 4177 } });
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({ channel: 'msedge' });
const shots = [];
const failed = [];

async function open(dataset, extra = []) {
	const ctx = await browser.newContext({
		viewport: { width: 360, height: 780 },
		baseURL: base,
		colorScheme: 'dark',
		serviceWorkers: 'block',
		reducedMotion: 'reduce'
	});
	await ctx.addInitScript(() => localStorage.setItem('helio.mic', 'later'));
	const page = await ctx.newPage();
	page.setDefaultTimeout(4000);
	await page.clock.setFixedTime(NOW);
	if (dataset) {
		await page.goto('/reglages');
		await page.waitForTimeout(500);
		await page.evaluate(
			(rows) =>
				new Promise((resolve, reject) => {
					const req = indexedDB.open('helio');
					req.onerror = () => reject(req.error);
					req.onsuccess = () => {
						const tx = req.result.transaction('events', 'readwrite');
						for (const r of rows) tx.objectStore('events').add(r);
						tx.oncomplete = () => resolve(req.result.close());
						tx.onerror = () => reject(tx.error);
					};
				}),
			[...DATASETS[dataset](NOW.getTime()), ...extra]
		);
	}
	const t = (id) => page.getByTestId(id).first();
	/** One screen: run the steps, shoot; a failing step is reported and does not stop the run. */
	async function shot(name, steps) {
		try {
			await steps?.();
			await page.waitForTimeout(350);
			const file = `${String(shots.length + 1).padStart(2, '0')}-${name}.jpg`;
			await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 60 });
			shots.push(file);
		} catch (e) {
			failed.push(`${name}: ${e.message.split('\n')[0]}`);
		}
	}
	const go = (url) => () => page.goto(url);
	return { ctx, page, t, shot, go };
}

// --- first launch
{
	const { ctx, shot, go } = await open(null);
	await shot('onboarding', go('/onboarding'));
	await ctx.close();
}

// --- calm screens, then a session
{
	const { ctx, page, t, shot, go } = await open('regulier');
	for (const [name, url] of [
		['aujourdhui', '/aujourdhui'],
		['plan', '/plan'],
		['progres', '/progres'],
		['historique', '/historique'],
		['bibliotheque', '/bibliotheque'],
		['materiel', '/materiel'],
		['reglages', '/reglages'],
		['journal-coach', '/journal-coach'],
		['ajouter', '/ajouter'],
		['entrainement', '/entrainement'],
		['exercice', '/exercice?id=goblet-squat']
	])
		await shot(name, go(url));

	await shot('preparation', async () => {
		await page.goto('/aujourdhui');
		await t('prepare').click();
		await t('session-sheet').waitFor();
	});
	await shot('preparation-ligne', () => t('sheet-row').click());
	await shot('seance-serie', async () => {
		await page.goto('/aujourdhui');
		await t('prepare').click();
		await t('sheet-start').click();
		await t('set-done').or(t('set-start')).waitFor();
	});
	await shot('seance-repos', async () => {
		if (await t('set-start').count()) await t('set-start').click();
		await t('set-done').click();
		await t('rest-skip').waitFor();
	});
	await shot('seance-pause', async () => {
		await t('rest-skip').click();
		await t('pause').click();
		await t('pause-sheet').waitFor();
	});
	await shot('seance-plan', async () => {
		await t('pause-plan').click();
		await t('sheet-row').click();
	});
	await ctx.close();
}

// --- free session, bar builder, summary
{
	const { ctx, page, t, shot, go } = await open('regulier', [BARBELL]);
	await shot('libre-choix', go('/seance?libre=1'));
	await shot('libre-serie', async () => {
		await t('pick-search-input').fill('développé couché barre');
		await page.getByTestId('pick-found').getByTestId('pick-row').first().click();
		await t('set-start').or(t('set-done')).waitFor();
	});
	await shot('monter-la-barre', () => t('bar-open').click());
	await shot('libre-repos', async () => {
		await t('bar-done').click();
		if (await t('set-start').count()) await t('set-start').click();
		await t('set-done').click();
		await t('rest-skip').waitFor();
	});
	await shot('bilan', async () => {
		await t('open-finish').click();
		await page.waitForURL(/bilan/);
	});
	await ctx.close();
}

// --- contact sheets
const sheet = await browser.newPage({ viewport: { width: 1092, height: 1596 } });
for (let i = 0; i < shots.length; i += 6) {
	const cells = shots.slice(i, i + 6).map((f) => {
		const data = fs.readFileSync(path.join(OUT, f)).toString('base64');
		return `<figure><figcaption>${f.slice(0, -4)}</figcaption><img src="data:image/jpeg;base64,${data}"></figure>`;
	});
	await sheet.setContent(
		`<style>body{margin:0;display:grid;grid-template-columns:repeat(3,360px);gap:6px;background:#888;font:14px sans-serif}figure{margin:0;background:#fff}figcaption{height:18px;padding-left:4px}img{display:block}</style>${cells.join('')}`
	);
	await sheet.screenshot({
		path: path.join(OUT, `planche-${i / 6 + 1}.jpg`),
		type: 'jpeg',
		quality: 65,
		fullPage: true
	});
}

await browser.close();
await server.close();
console.log(`${shots.length} screens, ${Math.ceil(shots.length / 6)} sheets in ${OUT}`);
if (failed.length) console.log(`failed:\n  ${failed.join('\n  ')}`);
