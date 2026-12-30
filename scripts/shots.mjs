#!/usr/bin/env node
/**
 * Quick screenshots of every screen, sized for reading by an LLM (fictional data only).
 *
 *   npm run build && node scripts/shots.mjs
 *
 * Output (git-ignored): refonte/captures/llm/NN-name.jpg (360x780) and planche-N.jpg (6 per sheet).
 * A screen that scrolls gets a second shot, name-suite. `--only extra` skips the main tour.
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

const ONLY = process.argv.includes('--only')
	? process.argv[process.argv.indexOf('--only') + 1]
	: '';

/** `mic`: stored answer to the mic question; `handsFree`: fake voice engine and posture sensor. */
async function open(
	dataset,
	extra = [],
	{ mic = 'later', handsFree = false, theme = 'dark' } = {}
) {
	const ctx = await browser.newContext({
		viewport: { width: 360, height: 780 },
		baseURL: base,
		colorScheme: theme,
		serviceWorkers: 'block',
		reducedMotion: 'reduce'
	});
	await ctx.addInitScript((th) => localStorage.setItem('helio.theme', th), theme);
	await ctx.addInitScript(
		([m, e]) => {
			if (m !== 'ask') localStorage.setItem('helio.mic', m);
			if (e) window.__HELIO_E2E__ = true;
		},
		[mic, handsFree]
	);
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
			// what is below the fold: scroll the main scroller (of the open sheet if any) once
			const scrolled = await page.evaluate(() => {
				const root = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body;
				const all = [document.scrollingElement, ...root.querySelectorAll('*')];
				const el = all.find(
					(e) =>
						e.scrollHeight > e.clientHeight + 40 &&
						e.clientHeight > 200 &&
						(e === document.scrollingElement
							? root === document.body
							: /auto|scroll/.test(getComputedStyle(e).overflowY))
				);
				if (!el) return false;
				window.__shotScroll = [el, el.scrollTop];
				el.scrollTop += el.clientHeight - 80;
				return el.scrollTop > window.__shotScroll[1];
			});
			if (scrolled) {
				await page.waitForTimeout(250);
				const more = `${String(shots.length + 1).padStart(2, '0')}-${name}-suite.jpg`;
				await page.screenshot({ path: path.join(OUT, more), type: 'jpeg', quality: 60 });
				shots.push(more);
				await page.evaluate(() => (window.__shotScroll[0].scrollTop = window.__shotScroll[1]));
			}
		} catch (e) {
			failed.push(`${name}: ${e.message.split('\n')[0]}`);
		}
	}
	const go = (url) => () => page.goto(url);
	return { ctx, page, t, shot, go };
}

if (ONLY !== 'extra') {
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
}

// --- first day, nothing done yet
{
	const { ctx, shot, go } = await open('j1');
	for (const name of ['aujourdhui', 'plan', 'progres', 'historique', 'journal-coach'])
		await shot(`vide-${name}`, go(`/${name}`));
	await shot('vide-exercice', go('/exercice?id=goblet-squat'));
	await ctx.close();
}

// --- after a break, and the screens the tour skips
{
	const { ctx, shot, go } = await open('retour');
	await shot('retour-aujourdhui', go('/aujourdhui'));
	await shot('retour-reprise', go('/reprise'));
	await shot('preparer', go('/preparer'));
	await shot('test-voix', go('/test-voix'));
	await ctx.close();
}

// --- in hand: menu, why, replace, correction, hold, transition (one fresh profile each)
async function inSession(run) {
	const api = await open('regulier');
	const { page, t } = api;
	const start = async () => {
		await page.goto('/aujourdhui');
		await t('prepare').click();
		await t('sheet-start').click();
		await t('set-done').or(t('set-start')).waitFor();
	};
	const done = async () => {
		if (await t('set-start').count()) await t('set-start').click();
		await t('set-done').click();
		await t('rest-skip').waitFor();
	};
	await run({ ...api, start, done });
	await api.ctx.close();
}
await inSession(async ({ t, shot, start }) => {
	await shot('serie-menu', async () => {
		await start();
		await t('more').click();
	});
	await shot('serie-remplacer', async () => {
		await t('replace').click();
		await t('replace-sheet').waitFor();
	});
});
await inSession(async ({ t, shot, start }) => {
	await shot('serie-pourquoi', async () => {
		await start();
		await t('coach-badge').or(t('coach-why')).click();
	});
});
await inSession(async ({ t, shot, start, done }) => {
	await shot('transition', async () => {
		await start();
		await done();
		await t('rest-skip').click();
		await done();
	});
});
await inSession(async ({ page, t, shot }) => {
	await shot('maintien-pret', async () => {
		await page.goto('/seance?libre=1');
		await t('pick-search-input').fill('planche');
		await page.getByTestId('pick-found').getByTestId('pick-row').first().click();
		await t('hold-screen').waitFor();
	});
});

// --- the rest of onboarding, the end of a planned session, a session added by hand
{
	const { ctx, page, t, shot } = await open(null);
	await shot('accueil-2', async () => {
		await page.goto('/onboarding');
		await t('skip').click();
	});
	for (const n of [3, 4, 5]) await shot(`accueil-${n}`, () => t('skip').click());
	await ctx.close();
}
await inSession(async ({ page, t, shot, start, done }) => {
	await shot('bilan-prevu', async () => {
		await start();
		await done();
		await t('pause').click();
		await t('pause-sheet').getByText('Terminer la séance').click();
		await page.waitForURL(/bilan/);
	});
});
{
	const { ctx, t, shot, go } = await open('regulier');
	await shot('ajouter-choix', async () => {
		await go('/ajouter')();
		await t('past-add').click();
	});
	await ctx.close();
}

// --- the mic question, then hands free (fake voice and posture)
{
	const { ctx, page, t, shot } = await open('regulier', [], { mic: 'ask', handsFree: true });
	const posture = (p) => page.evaluate((v) => window.__helioFakePosture.set(v), p);
	await shot('micro-question', async () => {
		await page.goto('/aujourdhui');
		await t('prepare').click();
		await t('sheet-start').click();
		await t('mic-preprompt').waitFor();
	});
	await shot('serie-micro-actif', async () => {
		await t('mic-accept').click();
		await t('set-done').or(t('set-start')).waitFor();
		if (await t('set-start').count()) await t('set-start').click();
	});
	await shot('pose-serie', async () => {
		await page.waitForTimeout(2200);
		await posture('posed');
		await t('set-posed').waitFor();
	});
	await shot('pose-repos', async () => {
		await posture('hand');
		await t('set-done').click();
		await t('rest-skip').waitFor();
		await page.waitForTimeout(2200);
		await posture('posed');
		await t('rest-posed').waitFor();
	});
	await ctx.close();
}

// --- light theme, a few screens
{
	const { ctx, t, shot, go } = await open('regulier', [], { theme: 'light' });
	await shot('clair-aujourdhui', go('/aujourdhui'));
	await shot('clair-serie', async () => {
		await t('prepare').click();
		await t('sheet-start').click();
		await t('set-done').or(t('set-start')).waitFor();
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
