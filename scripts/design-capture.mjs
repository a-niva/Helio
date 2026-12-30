#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-unused-vars, no-useless-assignment -- dev tooling */
/**
 * Helio visual capture bench (refonte visuelle, phase 1).
 *
 * Usage:
 *   npm run build
 *   npx vite preview --port 4177 --strictPort        # or: npm run preview -- --port 4177 --strictPort
 *   node scripts/design-capture.mjs [--only S04,S05] [--quick] [--stages p0,p1,p2]
 *
 * This script builds and serves nothing: it targets http://localhost:4177 and blocks every other
 * origin. Chromium channel `msedge`, headless, device scale factor 2, isMobile + hasTouch.
 * Reference view: 360x780, dark theme, dataset `regulier`.
 *
 *   --only S04,S05   restrict to those screen ids (existing captures of other screens are kept)
 *   --quick          P0 reference captures only (regulier, 360, dark + light), no 412, no datasets,
 *                    no variants, no motion, no fluidity, no journeys
 *   --stages p0,p1   choose stages (default p0,p1,p2). P0: screens, datasets, states, measures,
 *                    contact sheets. P1: variants, motion strips, components, texts. P2: fluidity,
 *                    journeys, landscape.
 *
 * Output (refonte/captures/, git-ignored): PNGs, planche-*.png, motion-*.png, parcours-*.png,
 * mesures.json, textes.md, index.md, captures.json (manifest merged across runs).
 * Fixtures (fictitious journals): scripts/design-fixtures/. No real user data is used.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DATASETS } from './design-fixtures/index.mjs';
import { EQUIPMENT } from './design-fixtures/common.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.BENCH_URL ?? 'http://localhost:4177';
const OUT = path.join(ROOT, 'refonte', 'captures');
const WORK = path.join(OUT, '_work');
const COMP = path.join(OUT, '_components');

// ---------------------------------------------------------------- args
const argv = process.argv.slice(2);
const argVal = (k) => {
	const i = argv.indexOf(k);
	return i >= 0 ? argv[i + 1] : null;
};
const ONLY = argVal('--only')
	? new Set(
			argVal('--only')
				.split(',')
				.map((s) => s.trim().toUpperCase())
		)
	: null;
const QUICK = argv.includes('--quick');
const STAGES = new Set(
	(argVal('--stages') ?? (QUICK ? 'p0' : 'p0,p1,p2')).split(',').map((s) => s.trim().toLowerCase())
);
const wantSid = (sid) => !ONLY || ONLY.has(sid);
const T0 = Date.now();

// ---------------------------------------------------------------- state
const manifest = []; // capture entries
const mesures = {}; // file -> measures
const missing = []; // { what, why }
const consoleLog = []; // { where, kind, text }
const blockedHosts = new Set();
const textsBySid = new Map(); // "S02 nominal" -> lines
const motionFiles = [];
const journeySummaries = [];
const fluidite = {};
const variantNotes = []; // font130/font200 notes
const componentIndex = {}; // kind -> [{file,label}]

const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const miss = (what, why) => {
	missing.push({ what, why: String(why).split('\n')[0].slice(0, 220) });
	log('MISSING', what, '-', String(why).split('\n')[0].slice(0, 120));
};
async function safe(label, fn) {
	try {
		return await fn();
	} catch (e) {
		miss(label, e?.message ?? e);
		return undefined;
	}
}

fs.mkdirSync(OUT, { recursive: true });
if (!ONLY && STAGES.has('p0')) {
	for (const f of fs.readdirSync(OUT)) {
		const p = path.join(OUT, f);
		if (fs.statSync(p).isFile()) fs.rmSync(p);
	}
	fs.rmSync(WORK, { recursive: true, force: true });
	fs.rmSync(COMP, { recursive: true, force: true });
}
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(COMP, { recursive: true });

const MANIFEST_FILE = path.join(OUT, 'captures.json');
const MES_FILE = path.join(OUT, 'mesures.json');
let prior = {
	captures: [],
	mesures: {},
	missing: [],
	texts: {},
	motion: [],
	journeys: [],
	fluidite: {},
	components: {},
	variantNotes: []
};
try {
	prior = { ...prior, ...JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')) };
	Object.assign(mesures, ONLY ? JSON.parse(fs.readFileSync(MES_FILE, 'utf8')) : {});
} catch {
	/* first run */
}

// ---------------------------------------------------------------- browser helpers
const THEMES = ['dark', 'light'];
let browser;

/**
 * Opens an isolated browser context (fresh IndexedDB), blocks the network except localhost,
 * seeds the dataset and returns { ctx, page }. dataset 'vide' = no journal at all.
 */
async function openCtx({
	dataset = 'regulier',
	theme = 'dark',
	w = 360,
	h = 780,
	mic = 'later',
	dsf = 2,
	seedPath = '/progres',
	cpu = 0,
	extra = [],
	tag = ''
}) {
	const ctx = await browser.newContext({
		viewport: { width: w, height: h },
		deviceScaleFactor: dsf,
		isMobile: true,
		hasTouch: true,
		baseURL: BASE,
		serviceWorkers: 'block',
		locale: 'fr-FR'
	});
	await ctx.route('**/*', (route) => {
		const u = new URL(route.request().url());
		if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return route.continue();
		blockedHosts.add(u.origin);
		return route.abort();
	});
	await ctx.addInitScript(
		([t, m]) => {
			try {
				localStorage.setItem('helio.theme', t);
				if (m !== 'ask') localStorage.setItem('helio.mic', m);
			} catch {
				/* storage unavailable */
			}
			window.__HELIO_E2E__ = true;
		},
		[theme, mic]
	);
	const page = await ctx.newPage();
	const where = `${tag || 'ctx'}:${dataset}:${theme}:${w}`;
	page.on('console', (m) => {
		if (m.type() === 'error')
			consoleLog.push({ where, kind: 'console.error', text: m.text().slice(0, 300) });
	});
	page.on('pageerror', (e) =>
		consoleLog.push({ where, kind: 'pageerror', text: String(e.message).slice(0, 300) })
	);
	if (dataset !== 'vide') {
		await page.goto(seedPath);
		await sleep(500);
		const rows = [...DATASETS[dataset](Date.now()), ...extra];
		await page.evaluate(
			(rs) =>
				new Promise((resolve, reject) => {
					const open = indexedDB.open('helio');
					open.onerror = () => reject(open.error);
					open.onsuccess = () => {
						const db = open.result;
						const tx = db.transaction('events', 'readwrite');
						for (const r of rs) tx.objectStore('events').add(r);
						tx.oncomplete = () => {
							db.close();
							resolve();
						};
						tx.onerror = () => reject(tx.error);
					};
				}),
			rows
		);
	}
	if (cpu) {
		const cdp = await ctx.newCDPSession(page);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
		ctx.__cdp = cdp;
	}
	return { ctx, page, where };
}

async function settle(page, ms = 450) {
	await page.evaluate(() => document.fonts?.ready).catch(() => {});
	await sleep(ms);
}

const vis = (page, tid) => page.getByTestId(tid).first();
async function waitTid(page, tid, timeout = 6000) {
	try {
		await page.getByTestId(tid).first().waitFor({ state: 'visible', timeout });
	} catch {
		throw new Error(
			`attente de [data-testid=${tid}] depassee (${timeout} ms) sur ${new URL(page.url()).pathname}`
		);
	}
}
const isVis = (page, tid) =>
	page
		.getByTestId(tid)
		.first()
		.isVisible()
		.catch(() => false);
const tapTid = (page, tid, timeout = 5000) =>
	page
		.getByTestId(tid)
		.first()
		.click({ timeout })
		.catch((e) => {
			throw new Error(
				`tap sur [data-testid=${tid}] impossible sur ${new URL(page.url()).pathname}: ${String(e.message).split('\n')[0]}`
			);
		});

// ---------------------------------------------------------------- measures (runs in the page)
function measureInPage(opts) {
	const SCALE = new Set([0, 4, 8, 12, 16, 24, 32, 48, 64]);
	const vw = window.innerWidth;
	const rootCs = getComputedStyle(document.documentElement);
	const padTok = parseFloat(rootCs.getPropertyValue('--pad')) || 16;
	const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TITLE', 'HEAD', 'BR']);
	const csCache = new Map();
	const cs = (el) => {
		let c = csCache.get(el);
		if (!c) csCache.set(el, (c = getComputedStyle(el)));
		return c;
	};
	const sel = (el) => {
		let s = el.tagName.toLowerCase();
		if (el.id) s += '#' + el.id;
		const tid = el.getAttribute('data-testid');
		if (tid) s += `[data-testid=${tid}]`;
		const cls = (typeof el.className === 'string' ? el.className : '')
			.split(/\s+/)
			.filter((c) => c && !/^svelte-/.test(c))
			.slice(0, 2);
		if (cls.length) s += '.' + cls.join('.');
		return s;
	};
	const rectOf = (el) => el.getBoundingClientRect();
	const isVisible = (el) => {
		const c = cs(el);
		if (c.display === 'none' || c.visibility === 'hidden' || c.visibility === 'collapse')
			return false;
		if (parseFloat(c.opacity) === 0) return false;
		const r = rectOf(el);
		if (r.width < 1 || r.height < 1) return false;
		if (r.right <= 0 || r.left >= vw) return false;
		return true;
	};
	const parseColor = (s) => {
		if (!s) return null;
		let m = s.match(/^rgba?\(([^)]+)\)/);
		if (m) {
			const p = m[1].split(/[\s,/]+/).filter(Boolean);
			const n = p.map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x)));
			return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
		}
		m = s.match(/^color\(srgb ([^)]+)\)/);
		if (m) {
			const p = m[1].split(/[\s/]+/).filter(Boolean);
			const n = p.map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : parseFloat(x)));
			return [n[0] * 255, n[1] * 255, n[2] * 255, n.length > 3 ? n[3] : 1];
		}
		return null;
	};
	const hex = (c) =>
		'#' +
		c
			.slice(0, 3)
			.map((x) => Math.round(x).toString(16).padStart(2, '0'))
			.join('') +
		(c[3] < 1 ? `/${c[3].toFixed(2)}` : '');

	// tokens resolved for the current theme
	const names = new Set();
	const walk = (rs) => {
		for (const r of rs) {
			if (r.style && r.selectorText && /:root|data-theme/.test(r.selectorText))
				for (let i = 0; i < r.style.length; i++)
					if (r.style[i].startsWith('--')) names.add(r.style[i]);
			if (r.cssRules) walk(r.cssRules);
		}
	};
	for (const ss of document.styleSheets) {
		try {
			walk(ss.cssRules);
		} catch {
			/* cross-origin sheet */
		}
	}
	const holder = document.createElement('div');
	holder.style.cssText = 'position:absolute;visibility:hidden;color:rgb(1,2,3)';
	const probe = document.createElement('span');
	holder.appendChild(probe);
	document.body.appendChild(holder);
	const tokens = [];
	for (const n of names) {
		probe.style.color = `var(${n})`;
		const c = getComputedStyle(probe).color;
		if (c !== 'rgb(1, 2, 3)') {
			const p = parseColor(c);
			if (p) tokens.push({ n, p });
		}
	}
	holder.remove();
	const isToken = (c) =>
		c[3] === 0 ||
		tokens.some(
			(t) =>
				Math.abs(t.p[0] - c[0]) <= 1.5 &&
				Math.abs(t.p[1] - c[1]) <= 1.5 &&
				Math.abs(t.p[2] - c[2]) <= 1.5
		);
	const action = tokens.find((t) => t.n === '--action')?.p ?? null;

	const all = [...document.body.querySelectorAll('*')].filter(
		(el) =>
			!SKIP.has(el.tagName) && !(el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg')
	);
	const vEls = all.filter(isVisible);
	const textNodesOf = (el) =>
		[...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());

	// 1. text styles
	const styleMap = new Map();
	for (const el of vEls) {
		if (!textNodesOf(el).length) continue;
		const c = cs(el);
		const size = parseFloat(c.fontSize);
		if (size >= 120) continue;
		const key = `${c.fontFamily.split(',')[0].replace(/["']/g, '').trim()}|${c.fontSize}|${c.fontWeight}|${c.lineHeight}`;
		const e = styleMap.get(key) ?? {
			n: 0,
			sample: sel(el),
			text: textNodesOf(el)[0].textContent.trim().slice(0, 24)
		};
		e.n++;
		styleMap.set(key, e);
	}
	const textStyles = [...styleMap].map(([k, v]) => ({ style: k, ...v }));

	// 2. spacing off the scale
	const spacing = [];
	const seenSp = new Set();
	const props = [
		'marginTop',
		'marginRight',
		'marginBottom',
		'marginLeft',
		'paddingTop',
		'paddingRight',
		'paddingBottom',
		'paddingLeft',
		'rowGap',
		'columnGap'
	];
	for (const el of vEls) {
		const c = cs(el);
		for (const p of props) {
			const raw = c[p];
			if (!raw || raw === 'normal' || raw === 'auto') continue;
			const v = Math.round(Math.abs(parseFloat(raw)) * 100) / 100;
			if (Number.isNaN(v) || SCALE.has(v) || v === padTok) continue;
			if ((p === 'marginLeft' || p === 'marginRight') && c.marginLeft === c.marginRight) continue; // auto-centred
			const k = `${sel(el)}|${p}|${v}`;
			if (seenSp.has(k)) continue;
			seenSp.add(k);
			spacing.push({ sel: sel(el), prop: p, value: v, maybeAuto: v > 64 });
		}
	}

	// 3. colors outside the tokens
	const colors = [];
	const seenCol = new Set();
	const addCol = (el, prop, raw) => {
		const c = parseColor(raw);
		if (!c || c[3] === 0 || isToken(c)) return;
		const k = `${sel(el)}|${prop}|${raw}`;
		if (seenCol.has(k)) return;
		seenCol.add(k);
		colors.push({ sel: sel(el), prop, value: hex(c) });
	};
	for (const el of vEls) {
		const c = cs(el);
		if (textNodesOf(el).length) addCol(el, 'color', c.color);
		addCol(el, 'background-color', c.backgroundColor);
		for (const side of ['Top', 'Right', 'Bottom', 'Left'])
			if (parseFloat(c[`border${side}Width`]) > 0 && c[`border${side}Style`] !== 'none')
				addCol(el, `border-${side.toLowerCase()}-color`, c[`border${side}Color`]);
	}

	// 4. contrast
	const lum = (c) => {
		const f = (v) => {
			v /= 255;
			return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
		};
		return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
	};
	const over = (top, bot) => {
		const a = top[3] + bot[3] * (1 - top[3]);
		if (a === 0) return [0, 0, 0, 0];
		return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat([a]);
	};
	const effOpacity = (el) => {
		let o = 1;
		for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(cs(n).opacity);
		return o;
	};
	const backdrop = (el) => {
		const layers = [];
		let unknown = false;
		for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
			const c = cs(n);
			if (c.backgroundImage && c.backgroundImage !== 'none') unknown = true;
			const b = parseColor(c.backgroundColor);
			if (b && b[3] > 0) layers.push(b);
			if (b && b[3] >= 0.99) break;
		}
		let acc = [255, 255, 255, 1];
		for (let i = layers.length - 1; i >= 0; i--) acc = over(layers[i], acc);
		return { bg: acc, unknown };
	};
	const contrast = [];
	let contrastChecked = 0;
	let contrastUnknown = 0;
	const seenCt = new Set();
	for (const el of vEls) {
		const tn = textNodesOf(el);
		if (!tn.length) continue;
		const c = cs(el);
		const size = parseFloat(c.fontSize);
		const fg0 = parseColor(c.color);
		if (!fg0) continue;
		const { bg, unknown } = backdrop(el);
		if (unknown) {
			contrastUnknown++;
			continue;
		}
		const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * effOpacity(el)], bg);
		const L1 = lum(fg);
		const L2 = lum(bg);
		const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
		contrastChecked++;
		const need = size >= 24 ? 3 : 4.5;
		const need7 = opts.isSession && size >= 88 ? 7 : 0;
		if (ratio < need || (need7 && ratio < need7)) {
			const k = sel(el) + tn[0].textContent.trim().slice(0, 12);
			if (seenCt.has(k)) continue;
			seenCt.add(k);
			contrast.push({
				sel: sel(el),
				text: tn[0].textContent.trim().slice(0, 24),
				ratio: Math.round(ratio * 100) / 100,
				size,
				need: need7 || need,
				fg: hex(fg),
				bg: hex(bg)
			});
		}
	}

	// 5. touch targets
	const minHit = opts.isSession ? 56 : 44;
	const IA =
		'button,a,[role=button],[role=switch],[role=radio],[role=checkbox],[role=tab],input:not([type=hidden]),select,textarea,summary,label';
	const targets = [];
	for (const el of document.body.querySelectorAll(IA)) {
		if (el.tagName === 'LABEL' && !el.querySelector('input,select,textarea')) continue;
		if (el.tagName === 'A' && !el.hasAttribute('href')) continue;
		if (el.closest('label') && el.tagName !== 'LABEL') continue;
		if (!isVisible(el)) continue;
		const r = rectOf(el);
		if (r.width < 3 || r.height < 3) continue;
		if (r.width < minHit - 0.5 || r.height < minHit - 0.5)
			targets.push({
				sel: sel(el),
				text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20),
				w: Math.round(r.width * 10) / 10,
				h: Math.round(r.height * 10) / 10
			});
	}

	// 6. --action elements
	const actionEls = [];
	if (action)
		for (const el of vEls) {
			const b = parseColor(cs(el).backgroundColor);
			if (
				b &&
				b[3] > 0.9 &&
				Math.abs(b[0] - action[0]) <= 1.5 &&
				Math.abs(b[1] - action[1]) <= 1.5 &&
				Math.abs(b[2] - action[2]) <= 1.5
			)
				actionEls.push(sel(el));
		}

	// 7. small text
	const tiny = [];
	for (const el of vEls) {
		const tn = textNodesOf(el);
		if (!tn.length) continue;
		const size = parseFloat(cs(el).fontSize);
		if (size < 13) tiny.push({ sel: sel(el), text: tn[0].textContent.trim().slice(0, 24), size });
	}

	// 8. truncation
	const truncated = [];
	for (const el of vEls) {
		const c = cs(el);
		const hidX = c.overflowX === 'hidden' || c.overflowX === 'clip';
		const hidY = c.overflowY === 'hidden' || c.overflowY === 'clip';
		const hasText = (el.innerText || '').trim().length > 0;
		if (!hasText) continue;
		if ((hidX || c.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1)
			truncated.push({
				sel: sel(el),
				text: el.innerText.trim().slice(0, 30),
				sw: el.scrollWidth,
				cw: el.clientWidth
			});
		else if (
			hidY &&
			el.scrollHeight > el.clientHeight + 1 &&
			c.display !== 'flex' &&
			el.tagName !== 'BODY' &&
			el.tagName !== 'HTML' &&
			c.webkitLineClamp !== 'none'
		)
			truncated.push({
				sel: sel(el),
				text: el.innerText.trim().slice(0, 30),
				sh: el.scrollHeight,
				ch: el.clientHeight
			});
	}

	// 9. horizontal overflow
	const docRoot = document.documentElement;
	const overflowX = docRoot.scrollWidth > vw + 1;
	const overflowers = overflowX
		? vEls
				.filter((el) => rectOf(el).right > vw + 1)
				.slice(0, 5)
				.map((el) => `${sel(el)} right=${Math.round(rectOf(el).right)}`)
		: [];

	// 10. nested boxes
	const depthMap = new Map();
	let maxDepth = 0;
	let maxSel = '';
	const boxed = (el) => {
		const c = cs(el);
		if (el === document.body) return false;
		const r = rectOf(el);
		if (r.width < 12 || r.height < 12) return false;
		const border = ['Top', 'Right', 'Bottom', 'Left'].some(
			(s) =>
				parseFloat(c[`border${s}Width`]) > 0 &&
				c[`border${s}Style`] !== 'none' &&
				(parseColor(c[`border${s}Color`]) ?? [0, 0, 0, 0])[3] > 0
		);
		const bg = (parseColor(c.backgroundColor) ?? [0, 0, 0, 0])[3] > 0;
		return border || bg || (c.backgroundImage && c.backgroundImage !== 'none');
	};
	for (const el of all) {
		const parent = el.parentElement;
		const base = parent ? (depthMap.get(parent) ?? 0) : 0;
		const d = base + (isVisible(el) && boxed(el) ? 1 : 0);
		depthMap.set(el, d);
		if (d > maxDepth) {
			maxDepth = d;
			maxSel = sel(el);
		}
	}

	// 11. overlaps of text (for font scaling checks)
	const rects = [];
	for (const el of vEls) {
		const tn = textNodesOf(el);
		if (!tn.length) continue;
		const range = document.createRange();
		range.selectNodeContents(el);
		const r = range.getBoundingClientRect();
		if (r.width > 1 && r.height > 1) rects.push({ el, r });
	}
	let overlaps = 0;
	const overlapSamples = [];
	const cap = rects.slice(0, 350);
	for (let i = 0; i < cap.length; i++)
		for (let j = i + 1; j < cap.length; j++) {
			const a = cap[i];
			const b = cap[j];
			if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
			const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
			const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
			if (ix > 2 && iy > 4) {
				overlaps++;
				if (overlapSamples.length < 5) overlapSamples.push(`${sel(a.el)} x ${sel(b.el)}`);
			}
		}
	const sizes = vEls
		.filter((el) => textNodesOf(el).length)
		.map((el) => parseFloat(cs(el).fontSize));

	return {
		url: location.pathname + location.search,
		viewport: [vw, window.innerHeight],
		docHeight: docRoot.scrollHeight,
		textStyles,
		spacing,
		colors,
		contrast: { checked: contrastChecked, unknownBackground: contrastUnknown, fails: contrast },
		targets: { min: minHit, small: targets },
		actionElements: actionEls,
		tinyText: tiny,
		truncated,
		overflowX: { overflow: overflowX, scrollWidth: docRoot.scrollWidth, offenders: overflowers },
		boxDepth: { max: maxDepth, at: maxSel },
		textOverlaps: { count: overlaps, samples: overlapSamples },
		fontSizeSum: Math.round(sizes.reduce((a, b) => a + b, 0)),
		tokenCount: tokens.length
	};
}

/** Short list of threshold breaches for the index. */
function flagsOf(m) {
	if (!m || m.error) return m?.error ? ['mesure indisponible'] : [];
	const f = [];
	if (m.textStyles.length > 5) f.push(`styles texte ${m.textStyles.length}>5`);
	const sp = m.spacing.filter((s) => !s.maybeAuto).length;
	if (sp) f.push(`espacement hors echelle ${sp}`);
	if (m.colors.length) f.push(`couleurs hors jetons ${m.colors.length}`);
	if (m.contrast.fails.length) f.push(`contraste ${m.contrast.fails.length}`);
	if (m.targets.small.length) f.push(`cibles <${m.targets.min}px ${m.targets.small.length}`);
	if (m.actionElements.length > 1) f.push(`--action x${m.actionElements.length}`);
	if (m.tinyText.length) f.push(`texte <13px ${m.tinyText.length}`);
	if (m.truncated.length) f.push(`tronque ${m.truncated.length}`);
	if (m.overflowX.overflow) f.push('debordement horizontal');
	if (m.boxDepth.max > 2) f.push(`boites imbriquees ${m.boxDepth.max}`);
	if (m.textOverlaps?.count) f.push(`chevauchement ${m.textOverlaps.count}`);
	if (m.pressed && m.pressed.some((p) => !p.distinct)) f.push('sans etat presse');
	return f;
}

// ---------------------------------------------------------------- capture primitives
const fileName = (m) =>
	`${m.sid}-${m.state}-${m.theme}-${m.w}-${m.dataset}${m.variant ? '-' + m.variant : ''}.png`;
const isRef = (m) => m.theme === 'dark' && m.w === 360 && m.dataset === 'regulier' && !m.landscape;

function record(m, file, extra = {}) {
	const entry = {
		file,
		sid: m.sid,
		state: m.state,
		theme: m.theme,
		size: m.landscape ? '780x360' : m.w === 412 ? '412x915' : '360x780',
		w: m.w,
		dataset: m.dataset,
		...(m.sheet ? { sheet: true } : {}),
		variant: m.variant ?? '',
		url: extra.url ?? '',
		flags: extra.flags ?? [],
		note: extra.note ?? ''
	};
	const i = manifest.findIndex((e) => e.file === file);
	if (i >= 0) manifest[i] = entry;
	else manifest.push(entry);
}

async function scrollInfo(page) {
	return page.evaluate(() => {
		const doc = document.scrollingElement || document.documentElement;
		let best = { sh: doc.scrollHeight, ch: window.innerHeight, inner: false };
		for (const el of document.querySelectorAll('*')) {
			const c = getComputedStyle(el);
			if (
				(c.overflowY === 'auto' || c.overflowY === 'scroll') &&
				el.scrollHeight > el.clientHeight + 8 &&
				el.clientHeight > 200
			) {
				const extra = el.scrollHeight - el.clientHeight;
				if (extra > best.sh - best.ch)
					best = { sh: window.innerHeight + extra, ch: window.innerHeight, inner: true };
			}
		}
		return best;
	});
}

/** Full-page shot of scrollable screens (document scroll, or inner scroller by growing the viewport). */
async function fullShot(page, file) {
	const info = await scrollInfo(page);
	if (info.sh <= info.ch + 8) return false;
	const vp = page.viewportSize();
	if (!info.inner) {
		await page.screenshot({ path: path.join(OUT, file), fullPage: true });
		return true;
	}
	const target = Math.min(info.sh, 7000);
	await page.setViewportSize({ width: vp.width, height: target });
	await sleep(350);
	await page.screenshot({ path: path.join(OUT, file) });
	await page.setViewportSize(vp);
	await sleep(250);
	return true;
}

/** Press-state check on a main button: computed style before / during mouse down. Optionally screenshots. */
async function pressCheck(page, tid, m, shot) {
	const loc = page.getByTestId(tid).first();
	const snap = (el) => {
		const c = getComputedStyle(el);
		return [
			'backgroundColor',
			'color',
			'borderTopColor',
			'boxShadow',
			'transform',
			'filter',
			'opacity',
			'translate',
			'scale',
			'outlineColor'
		]
			.map((p) => c[p])
			.join('|');
	};
	await loc.waitFor({ state: 'visible', timeout: 3000 });
	const before = await loc.evaluate(snap);
	const box = await loc.boundingBox();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await sleep(260);
	const during = await loc.evaluate(snap);
	if (shot) {
		const f = fileName({ ...m, state: m.state + '-pressed', variant: '' });
		await page.screenshot({ path: path.join(OUT, f) });
		record({ ...m, state: m.state + '-pressed', variant: '' }, f, {
			url: page.url(),
			note: `appui maintenu sur ${tid}`
		});
	}
	await page.mouse.move(2, 2);
	await page.mouse.up();
	await sleep(200);
	return { testid: tid, distinct: before !== during, before, during };
}

/**
 * The central capture: viewport shot + full shot when scrollable + measures (+ pressed check, variants,
 * components and texts for the reference view). m = {sid,state,theme,w,dataset,press?,full?,expect?}
 */
async function cap(page, m, opts = {}) {
	if (!wantSid(m.sid)) return;
	const file = fileName(m);
	await settle(page, opts.settle ?? 450);
	await page.screenshot({ path: path.join(OUT, file) });
	const url = page.url();
	let flags = [];
	let note = '';
	let mes = null;
	if (opts.measure !== false) {
		try {
			mes = await page.evaluate(measureInPage, {
				isSession: new URL(url).pathname.startsWith('/seance')
			});
			if (m.press) {
				mes.pressed = [];
				for (const tid of [].concat(m.press))
					mes.pressed.push(
						await pressCheck(page, tid, m, opts.pressShot !== false).catch((e) => ({
							testid: tid,
							distinct: true,
							error: String(e.message).split('\n')[0]
						}))
					);
			}
			mesures[file] = mes;
			flags = flagsOf(mes);
		} catch (e) {
			mesures[file] = { error: String(e.message).split('\n')[0] };
			flags = ['mesure indisponible'];
		}
	}
	if (m.expect && !new URL(url).pathname.startsWith(m.expect))
		note = `redirige vers ${new URL(url).pathname}`;
	record(m, file, { url, flags, note });
	const live =
		new URL(url).pathname.startsWith('/seance') && !new URL(url).pathname.includes('bilan');
	if (m.full !== false && opts.full !== false && !live) {
		const ff = fileName({ ...m, variant: 'full' });
		if (await fullShot(page, ff).catch(() => false))
			record({ ...m, variant: 'full' }, ff, { url, note: 'page entiere' });
	}
	if (isRef(m) && !m.variant) {
		if (STAGES.has('p1')) {
			await safe(`${m.sid}-${m.state} textes`, () => collectTexts(page, m));
			await safe(`${m.sid}-${m.state} composants`, () => collectComponents(page, m));
			if (opts.variants !== false)
				await safe(`${m.sid}-${m.state} variantes`, () => variants(page, m, file, mes));
		}
	}
	return file;
}

// ---------------------------------------------------------------- variants (P1)
let utilPage = null;
async function getUtil() {
	if (!utilPage) {
		const c = await browser.newContext({
			viewport: { width: 800, height: 600 },
			deviceScaleFactor: 2
		});
		utilPage = await c.newPage();
	}
	return utilPage;
}

const DEUTAN_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" id="__deut" width="0" height="0" style="position:absolute"><filter id="__deutf" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0  0.280 0.673 0.047 0 0  -0.012 0.043 0.969 0 0  0 0 0 1 0"/></filter></svg>';

async function variants(page, m, refFile, baseMes) {
	const shoot = async (variant, apply, undo, measure) => {
		await page.evaluate(apply);
		await sleep(250);
		const vm = { ...m, variant };
		const f = fileName(vm);
		await page.screenshot({ path: path.join(OUT, f) });
		let note = '';
		let flags = [];
		if (measure) {
			const mm = await page.evaluate(measureInPage, {
				isSession: new URL(page.url()).pathname.startsWith('/seance')
			});
			mesures[f] = mm;
			const pieces = [];
			if (mm.textOverlaps.count) pieces.push(`chevauchement de texte: ${mm.textOverlaps.count}`);
			if (mm.truncated.length) pieces.push(`texte tronque: ${mm.truncated.length}`);
			if (mm.overflowX.overflow) pieces.push('debordement horizontal');
			const scaled = baseMes && baseMes.fontSizeSum ? mm.fontSizeSum / baseMes.fontSizeSum : null;
			if (scaled !== null)
				pieces.push(
					`somme des tailles de police x${scaled.toFixed(2)}${scaled < 1.05 ? ' (le texte ne grossit pas: la police racine est ignoree)' : ''}`
				);
			note = pieces.join('; ') || 'rien ne se chevauche ni ne coupe';
			variantNotes.push({ file: f, note });
			flags = [];
			if (mm.textOverlaps.count) flags.push(`chevauchement ${mm.textOverlaps.count}`);
			if (mm.truncated.length) flags.push(`tronque ${mm.truncated.length}`);
			if (mm.overflowX.overflow) flags.push('debordement horizontal');
		}
		record(vm, f, { url: page.url(), note, flags });
		await page.evaluate(undo);
		await sleep(120);
		return f;
	};
	await shoot(
		'blur',
		() => (document.documentElement.style.filter = 'blur(6px)'),
		() => (document.documentElement.style.filter = '')
	);
	await shoot(
		'gray',
		() => (document.documentElement.style.filter = 'grayscale(1)'),
		() => (document.documentElement.style.filter = '')
	);
	await shoot(
		'deutan',
		(svg) => {
			const d = document.createElement('div');
			d.id = '__deutwrap';
			d.innerHTML = svg;
			document.body.appendChild(d);
			document.documentElement.style.filter = 'url(#__deutf)';
		},
		() => {
			document.getElementById('__deutwrap')?.remove();
			document.documentElement.style.filter = '';
		}
	).catch(() => {});
	await shoot(
		'grid',
		() => {
			const o = document.createElement('div');
			o.id = '__gridov';
			o.style.cssText =
				'position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,0,200,.28) 0 1px,transparent 1px 8px),linear-gradient(90deg,rgba(0,220,255,.7) 0 1px,transparent 1px calc(100% - 1px),rgba(0,220,255,.7) calc(100% - 1px)),linear-gradient(90deg,transparent 0 16px,rgba(0,220,255,.7) 16px 17px,transparent 17px calc(100% - 17px),rgba(0,220,255,.7) calc(100% - 17px) calc(100% - 16px),transparent calc(100% - 16px))';
			document.body.appendChild(o);
		},
		() => document.getElementById('__gridov')?.remove()
	);
	// distance: 27 % width + light blur, rendered through an HTML page
	{
		const vm = { ...m, variant: 'distance' };
		const f = fileName(vm);
		const buf = fs.readFileSync(path.join(OUT, refFile));
		const u = await getUtil();
		await u.setContent(
			`<body style="margin:0;background:#888"><img id="i" style="width:${Math.round(m.w * 0.27)}px;filter:blur(0.6px);display:block" src="data:image/png;base64,${buf.toString('base64')}"></body>`
		);
		await u.waitForFunction(() => document.getElementById('i').complete);
		await u.locator('#i').screenshot({ path: path.join(OUT, f) });
		record(vm, f, { url: page.url(), note: 'reduit a 27 % + flou 0,6 px (1,5 m)' });
	}
	await shoot(
		'font130',
		() => (document.documentElement.style.fontSize = '130%'),
		() => (document.documentElement.style.fontSize = ''),
		true
	);
	await shoot(
		'font200',
		() => (document.documentElement.style.fontSize = '200%'),
		() => (document.documentElement.style.fontSize = ''),
		true
	);
}

// ---------------------------------------------------------------- texts and components (P1)
async function collectTexts(page, m) {
	const lines = await page.evaluate(() => {
		const out = [];
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		const seen = new Set();
		for (let n = w.nextNode(); n; n = w.nextNode()) {
			const t = n.textContent.replace(/\s+/g, ' ').trim();
			const el = n.parentElement;
			if (!t || !el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
			const r = el.getBoundingClientRect();
			const c = getComputedStyle(el);
			if (r.width < 1 || r.height < 1 || c.visibility === 'hidden' || c.display === 'none')
				continue;
			if (seen.has(t)) continue;
			seen.add(t);
			out.push(t);
		}
		for (const el of document.querySelectorAll('[aria-label],[title],input[placeholder]')) {
			const r = el.getBoundingClientRect();
			if (r.width < 1) continue;
			for (const a of ['aria-label', 'title', 'placeholder']) {
				const v = el.getAttribute(a);
				if (v && !seen.has(v)) {
					seen.add(v);
					out.push(`(${a}) ${v}`);
				}
			}
		}
		return out;
	});
	textsBySid.set(`${m.sid} ${m.state}`, lines);
}

const COMPONENT_KINDS = {
	boutons:
		'button:not([role=radio]):not([role=tab]):not([role=switch]), a[class*=btn], [data-testid=ui-button]',
	'lignes de liste':
		'[data-testid=session-row],[data-testid=plan-row],[data-testid=alt-row],[data-testid=recent-row],[data-testid=ui-exercise-row],[data-testid=learned-row],[data-testid=journal-entry],[data-testid=prep-item],.row',
	'en-tetes': 'header, [data-testid=ui-header], [data-testid=session-header], [data-testid=tabs]',
	'titres de section': 'h2, h3, [class*=section-title], [class*=list-label]',
	'etats vides': '[data-testid$=empty], [data-testid=progres-empty]',
	feuilles: '[role=dialog]',
	pastilles: '[data-testid=ui-chip], [role=radio], [data-testid^=pill-], [data-testid^=min-]',
	toasts: '[data-testid=toast], [data-testid=ui-toast]'
};
async function collectComponents(page, m) {
	for (const [kind, selector] of Object.entries(COMPONENT_KINDS)) {
		const loc = page.locator(selector);
		const n = Math.min(await loc.count(), 40);
		let taken = 0;
		for (let i = 0; i < n && taken < 5; i++) {
			const el = loc.nth(i);
			if (!(await el.isVisible().catch(() => false))) continue;
			const box = await el.boundingBox().catch(() => null);
			if (!box || box.width < 24 || box.height < 16 || box.width > 400 || box.height > 600)
				continue;
			const dir = path.join(COMP, kind.replace(/\W+/g, '_'));
			fs.mkdirSync(dir, { recursive: true });
			const f = path.join(dir, `${m.sid}-${m.state}-${taken}.png`);
			try {
				await el.screenshot({ path: f, timeout: 1500 });
				(componentIndex[kind] ??= []).push({
					file: path.relative(OUT, f),
					label: `${m.sid} ${m.state}`
				});
				taken++;
			} catch {
				/* element moved */
			}
		}
	}
}

// ---------------------------------------------------------------- P0: static screens
const STATIC = [
	{ sid: 'S02', route: '/aujourdhui', ready: 'today', press: 'start', data: true },
	{
		sid: 'S03',
		route: '/aujourdhui?seance=1',
		ready: 'session-sheet',
		press: 'sheet-start',
		data: true
	},
	{ sid: 'S12', route: '/progres', ready: 'progres', data: true },
	{ sid: 'S13', route: '/exercice?id=goblet-squat', ready: 'exercice', data: true },
	{ sid: 'S14', state: 'journal', route: '/journal-coach', ready: 'journal-coach' },
	{ sid: 'S15', route: '/plan', ready: 'plan', data: true },
	{ sid: 'S16', route: '/bibliotheque', ready: 'bibliotheque' },
	{ sid: 'S17', route: '/historique', ready: 'historique', data: true },
	{ sid: 'S18', route: '/materiel', ready: 'materiel' },
	{ sid: 'S19', route: '/reglages', ready: 'reglages' },
	{ sid: 'S20', route: '/test-voix', ready: 'test-voix' },
	{ sid: 'S25', route: '/onboarding/plan', ready: 'ton-plan', data: true },
	{ sid: 'S21', route: '/reprise', ready: 'reprise', data: true, onlyDataset: 'retour' }
];

async function gotoScreen(page, route, ready) {
	await page.goto(route);
	if (ready) await waitTid(page, ready, 5000).catch(() => {});
}

/** All static screens in one context (one dataset, theme, size). */
async function staticPass({ dataset, theme, w, h, screens, extras = false }) {
	const wanted = screens.filter(
		(s) => wantSid(s.sid) && (!s.onlyDataset || s.onlyDataset === dataset)
	);
	if (!wanted.length) return;
	const label = `static ${dataset} ${theme} ${w}`;
	log(label);
	let session;
	try {
		session = await openCtx({ dataset, theme, w, h, tag: 'static' });
	} catch (e) {
		return miss(label, e.message);
	}
	const { ctx, page } = session;
	try {
		for (const s of wanted) {
			await safe(`${s.sid} ${s.route} ${dataset} ${theme} ${w}`, async () => {
				await gotoScreen(page, s.route, s.ready);
				const m = {
					sid: s.sid,
					state: s.state ?? 'nominal',
					theme,
					w,
					dataset,
					press: theme === 'dark' || dataset === 'regulier' ? s.press : undefined,
					expect: s.route.split('?')[0]
				};
				await cap(page, m);
				if (extras) await extraStates(page, s, { theme, w, dataset });
			});
		}
	} finally {
		await ctx.close();
	}
}

/** Additional states on the reference datasets: toggles, sheets, search, long names. */
async function extraStates(page, s, base) {
	const m = (state, o = {}) => ({ sid: s.sid, state, ...base, ...o });
	if (s.sid === 'S02') {
		await safe('S02 form-tired', async () => {
			await tapTid(page, 'form-tired');
			await cap(page, m('forme-fatigue'), { measure: false });
		});
		await safe('S02 offline', async () => {
			await page.context().setOffline(true);
			await sleep(500);
			await cap(page, m('hors-ligne'));
			await page.context().setOffline(false);
		});
	}
	if (s.sid === 'S12') {
		await safe('S12 detail progression', async () => {
			await page.goto('/progres/detail?q=progression');
			await waitTid(page, 'progress-chart');
			await cap(page, m('detail-progression'));
			const plot = page.getByTestId('progress-chart-plot');
			const box = await plot.boundingBox();
			await page.mouse.move(box.x + box.width * 0.62, box.y + box.height / 2);
			await sleep(300);
			await cap(page, m('detail-lecture'));
			await tapTid(page, 'progress-chart-toggle');
			await cap(page, m('tableau'));
		});
		await safe('S12 equilibre', async () => {
			await page.goto('/progres/detail?q=equilibre');
			await waitTid(page, 'balance-grid');
			await cap(page, m('equilibre-detail'));
		});
		await safe('S12 autre exercice', async () => {
			await page.goto('/progres/detail?q=progression');
			await waitTid(page, 'progres-detail');
			await tapTid(page, 'pill-goblet-squat');
			await cap(page, m('squat-charge'));
		});
	}
	if (s.sid === 'S13') {
		await safe('S13 nom long', async () => {
			await page.goto('/exercice?id=overhead-dumbbell-extension');
			await waitTid(page, 'exercice');
			await cap(page, m('nom-long'));
		});
		await safe('S13 isometrique', async () => {
			await page.goto('/exercice?id=plank');
			await waitTid(page, 'exercice');
			await cap(page, m('isometrique'));
		});
		await safe('S13 unilateral', async () => {
			await page.goto('/exercice?id=one-arm-dumbbell-row');
			await waitTid(page, 'exercice');
			await cap(page, m('unilateral'));
		});
	}
	if (s.sid === 'S16') {
		await safe('S16 recherche', async () => {
			await tapTid(page, 'search');
			await page.keyboard.type('extension', { delay: 20 });
			await cap(page, m('recherche'));
			await page.getByTestId('search').fill('zzzz');
			await cap(page, m('vide'));
		});
	}
	if (s.sid === 'S17') {
		await safe('S17 detail', async () => {
			await page.locator('[data-testid="cal-day"]:not([data-state="none"])').first().click();
			await sleep(500);
			await cap(page, m('detail'));
		});
	}
	if (s.sid === 'S19') {
		await safe('S19 groupes ouverts', async () => {
			await page.evaluate(() =>
				document.querySelectorAll('details').forEach((d) => (d.open = true))
			);
			await cap(page, m('groupes-ouverts'));
		});
		await safe('S19 effacer', async () => {
			await page.goto('/reglages');
			await waitTid(page, 'reglages');
			await page.evaluate(() =>
				document.querySelectorAll('details').forEach((d) => (d.open = true))
			);
			await tapTid(page, 'erase');
			await sleep(500);
			await cap(page, m('feuille-effacer'));
		});
	}
	if (s.sid === 'S03') {
		await safe('S03 retirer', async () => {
			const rm = page.getByTestId('remove').first();
			if (await rm.isVisible().catch(() => false)) {
				await rm.click();
				await cap(page, m('exercice-retire'));
			}
		});
	}
}

// ---------------------------------------------------------------- P0: session helpers
async function startSession(page) {
	await page.goto('/aujourdhui');
	await Promise.race([waitTid(page, 'today', 6000), waitTid(page, 'reprise', 6000)]).catch(
		() => {}
	);
	if (page.url().includes('/reprise')) await tapTid(page, 'reprise-go');
	else await tapTid(page, 'start');
	await Promise.race([
		waitTid(page, 'set-hand', 9000),
		waitTid(page, 'mic-preprompt', 9000),
		waitTid(page, 'hold-screen', 9000)
	]);
}
/** The day's session may open on an isometric hold: complete it and skip the rest until a set screen. */
async function untilSetHand(page, onHold = null) {
	for (let i = 0; i < 6; i++) {
		if (await isVis(page, 'set-hand')) return;
		if (await isVis(page, 'hold-screen')) {
			// S06: capture the hold screen before completing it (the day's first exercise may be a hold)
			if (onHold) await onHold();
			await runHold(page);
		} else if (await isVis(page, 'rest-skip')) await tapTid(page, 'rest-skip');
		await sleep(600);
	}
	await waitTid(page, 'set-hand');
}
async function closeSheet(page) {
	if (await isVis(page, 'sheet-close'))
		await page
			.getByTestId('sheet-close')
			.last()
			.click({ timeout: 2500 })
			.catch(() => page.keyboard.press('Escape'));
	else await page.keyboard.press('Escape');
	await sleep(450);
}
async function backToSet(page) {
	for (let i = 0; i < 5; i++) {
		if (page.url().includes('/remplacer')) await page.goBack().catch(() => {});
		else if (await isVis(page, 'sheet-close')) await closeSheet(page);
		else if (await isVis(page, 'set-hand')) return;
		else await page.keyboard.press('Escape');
		await sleep(450);
	}
}
async function setPosture(page, p) {
	await page.waitForFunction(() => !!window.__helioFakePosture, null, { timeout: 8000 });
	await page.evaluate((v) => window.__helioFakePosture.set(v), p);
}
async function runHold(page) {
	const zone = page.getByTestId('hold-zone');
	const lab = async () =>
		(await zone.getAttribute('aria-label', { timeout: 1500 }).catch(() => '')) ?? '';
	let l = await lab();
	if (/Lancer/i.test(l)) {
		await holdOn(page, zone);
		await sleep(500);
		l = await lab();
	}
	if (/Annuler/i.test(l)) {
		await page
			.waitForFunction(() => !document.querySelector('[data-testid=hold-countdown]'), null, {
				timeout: 10000
			})
			.catch(() => {});
		await sleep(300);
		l = await lab();
	}
	if (/Arr/i.test(l)) {
		await sleep(1300);
		await holdOn(page, zone);
		await sleep(800);
	}
}
async function holdOn(page, loc, ms = 420) {
	const box = await loc.boundingBox({ timeout: 2500 });
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await sleep(ms);
	await page.mouse.up();
}
async function finishViaPause(page) {
	await tapTid(page, 'pause');
	await waitTid(page, 'pause-sheet');
	await tapTid(page, 'pause-finish');
	await waitTid(page, 'bilan', 8000);
}
const say = (page, text, final = false) =>
	page.evaluate(([t, f]) => window.__helioFakeVoice.emit(t, f), [text, final]);

/**
 * One real session, captured at each state. `want` limits the captured keys (landscape pass).
 * Ends on S11 (bilan) of that session unless opts.abandon.
 */
async function sessionWalk(page, base, want = null, opts = {}) {
	const need = (k) => !want || want.has(k);
	const mm = (sid, state, o = {}) => ({ sid, state, ...base, ...o });
	const seenHold = { v: false };
	const seen = new Set();
	const captureHold = async () => {
		if (seen.has('hold')) return;
		seen.add('hold');
		if (!need('S06')) return;
		await safe('S06 maintien', async () => {
			await cap(page, mm('S06', 'hold-ready'));
			await holdOn(page, page.getByTestId('hold-zone'), 420);
			await sleep(700);
			if (await isVis(page, 'hold-countdown'))
				await cap(page, mm('S06', 'hold-countdown'), { measure: false, full: false });
			await page
				.waitForFunction(() => !document.querySelector('[data-testid=hold-countdown]'), null, {
					timeout: 9000
				})
				.catch(() => {});
			await sleep(1600);
			await cap(page, mm('S06', 'hold-running'));
		});
	};
	await startSession(page);
	await untilSetHand(page, captureHold);
	if (need('S04'))
		await safe('S04 main', () =>
			cap(
				page,
				mm('S04', 'set-hand', {
					press: base.theme === 'dark' || base.dataset === 'regulier' ? 'set-done' : undefined
				})
			)
		);
	if (need('S08'))
		await safe('S08 chargement', async () => {
			await tapTid(page, 'loading-open');
			await waitTid(page, 'loading-panel');
			await cap(page, mm('S08', 'loading-card'));
			await closeSheet(page);
		});
	if (need('S14'))
		await safe('S14 pourquoi', async () => {
			// the coach badge when the value moved, the diamond otherwise
			await tapTid(page, (await isVis(page, 'coach-badge')) ? 'coach-badge' : 'coach-why');
			await waitTid(page, 'why-sheet');
			await cap(page, mm('S14', 'why-sheet'));
			await closeSheet(page);
		});
	if (need('S09'))
		await safe('S09 remplacer', async () => {
			await tapTid(page, 'more');
			await waitTid(page, 'posed-mode');
			await cap(page, mm('S09', 'menu-plus'));
			await tapTid(page, 'replace');
			await waitTid(page, 'replace-sheet');
			await cap(page, mm('S09', 'replace-sheet'));
			await backToSet(page);
		});
	if (need('S26'))
		await safe('S26 pause', async () => {
			await backToSet(page);
			await tapTid(page, 'pause');
			await waitTid(page, 'pause-sheet');
			await cap(page, mm('S26', 'pause-sheet'));
			if (need('S10')) {
				await tapTid(page, 'pause-plan');
				await waitTid(page, 'plan-sheet');
				await cap(page, mm('S10', 'plan-sheet'));
			}
			await backToSet(page);
		});
	// posed: S05, S07P ; hand: S07
	await safe('postures', async () => {
		await backToSet(page);
		await setPosture(page, 'posed');
		await waitTid(page, 'set-posed');
		if (need('S05')) await cap(page, mm('S05', 'counting'));
		await sleep(2200);
		await holdOn(page, page.getByTestId('set-posed'), 450);
		await waitTid(page, 'rest-posed', 6000);
		if (need('S07P')) await cap(page, mm('S07P', 'rest-posed'));
		await sleep(2200);
		await setPosture(page, 'hand');
		await waitTid(page, 'rest-hand', 6000);
		if (need('S07'))
			await cap(
				page,
				mm('S07', 'rest-hand', {
					press: base.theme === 'dark' || base.dataset === 'regulier' ? 'rest-skip' : undefined
				})
			);
		await tapTid(page, 'rest-skip');
		await waitTid(page, 'set-hand');
	});
	// walk until hold / unilateral / transition have been seen
	const wantAny = need('S06') || need('S23') || need('S04');
	for (
		let guard = 0;
		wantAny && guard < 60 && !(seen.has('hold') && seen.has('uni') && seen.has('trans'));
		guard++
	) {
		if (page.url().includes('/bilan')) break;
		if (await isVis(page, 'transition-screen')) {
			if (!seen.has('trans')) {
				seen.add('trans');
				if (need('S23')) await safe('S23', () => cap(page, mm('S23', 'transition')));
			}
			await tapTid(page, 'rest-skip').catch(() => {});
			await sleep(450);
			continue;
		}
		if (await isVis(page, 'hold-screen')) {
			await captureHold();
			await safe('hold quick', () => runHold(page));
			continue;
		}
		if (await isVis(page, 'side-switch')) {
			if (!seen.has('uni')) {
				seen.add('uni');
				if (need('S04'))
					await safe('S04 unilateral', () => cap(page, mm('S04', 'unilateral-switch')));
			}
			if (await isVis(page, 'side-go')) await tapTid(page, 'side-go').catch(() => {});
			else await sleep(1200);
			continue;
		}
		if (await isVis(page, 'rest-hand')) {
			await tapTid(page, 'rest-skip').catch(() => {});
			await sleep(350);
			continue;
		}
		if (await isVis(page, 'set-hand')) {
			await tapTid(page, 'set-done').catch(() => {});
			await sleep(450);
			continue;
		}
		await sleep(300);
	}
	if (opts.abandon) return;
	await safe('S11 fin de walk', async () => {
		if (!page.url().includes('/bilan')) {
			// leave whatever screen we are on
			if (await isVis(page, 'rest-hand')) await tapTid(page, 'rest-skip').catch(() => {});
			await backToSet(page);
			await finishViaPause(page);
		}
		if (need('S11')) await cap(page, mm('S11', 'nominal', { press: 'finish-no-feel' }));
	});
}

/** Smallest session to reach the bilan: one set (heavier = record, lighter = nominal). */
async function miniSession(page, base, kind) {
	await startSession(page);
	await untilSetHand(page);
	const up = kind === 'record';
	for (let i = 0; i < (up ? 5 : 2); i++)
		await page
			.getByTestId(up ? 'stepper-inc' : 'stepper-dec')
			.first()
			.click()
			.catch(() => {});
	await tapTid(page, 'set-done');
	await waitTid(page, 'rest-hand', 6000);
	await sleep(400);
	await finishViaPause(page);
	if (up) await waitTid(page, 'record-stamp', 4000).catch(() => {}); // the number counts up first
	await cap(page, {
		sid: 'S11',
		state: kind,
		...base,
		press: kind === 'nominal' && base.dataset === 'regulier' ? 'finish-no-feel' : undefined
	});
}

// ---------------------------------------------------------------- P0: contexts
async function sessionPass({
	theme,
	w,
	h,
	dataset = 'regulier',
	want = null,
	landscape = false,
	tag = 'walk'
}) {
	const wantedSids = [
		'S04',
		'S05',
		'S06',
		'S07',
		'S07P',
		'S08',
		'S09',
		'S10',
		'S11',
		'S14',
		'S23',
		'S26'
	];
	if (!wantedSids.some(wantSid)) return;
	const label = `${tag} ${dataset} ${theme} ${w}x${h}`;
	log(label);
	const s = await openCtx({ dataset, theme, w, h, tag }).catch((e) => miss(label, e.message));
	if (!s) return;
	try {
		await safe(label, () => sessionWalk(s.page, { theme, w, dataset, landscape }, want));
	} finally {
		await s.ctx.close();
	}
}

async function miniPass({ theme = 'dark', w = 360, h = 780, dataset, kind }) {
	if (!wantSid('S11')) return;
	const label = `bilan ${kind} ${dataset} ${theme} ${w}`;
	log(label);
	const s = await openCtx({ dataset, theme, w, h, tag: 'bilan' }).catch((e) =>
		miss(label, e.message)
	);
	if (!s) return;
	try {
		await safe(label, () => miniSession(s.page, { theme, w, dataset }, kind));
	} finally {
		await s.ctx.close();
	}
}

async function voicePass({ theme, w = 360, h = 780 }) {
	if (!wantSid('S22') && !wantSid('S05')) return;
	const label = `voix ${theme} ${w}`;
	log(label);
	const s = await openCtx({ dataset: 'regulier', theme, w, h, mic: 'granted', tag: 'voix' }).catch(
		(e) => miss(label, e.message)
	);
	if (!s) return;
	const { page } = s;
	const base = { theme, w, dataset: 'regulier' };
	try {
		await safe(label, async () => {
			await startSession(page);
			await untilSetHand(page);
			await page.waitForFunction(
				() => !!window.__helioFakeVoice && !!window.__helioFakePosture,
				null,
				{ timeout: 9000 }
			);
			await sleep(800);
			await cap(page, { sid: 'S22', state: 'listening', ...base });
			await say(page, 'un deux trois');
			await sleep(400);
			await cap(page, { sid: 'S22', state: 'heard', ...base });
			await setPosture(page, 'posed');
			await waitTid(page, 'set-posed');
			const nums = 'un deux trois quatre cinq six sept huit neuf dix onze douze';
			await say(page, nums);
			await sleep(500);
			await cap(page, { sid: 'S05', state: 'counting-voice', ...base });
			await say(page, `${nums} stop`, true);
			await waitTid(page, 'rest-posed', 6000).catch(() => {});
			await sleep(700);
			await cap(page, { sid: 'S22', state: 'confirm-stop', ...base });
			await say(page, 'non onze', true);
			await sleep(700);
			await cap(page, { sid: 'S22', state: 'correction', ...base });
			await page.evaluate(() => window.__helioFakeVoice.engine.fail('network'));
			await sleep(800);
			await cap(page, { sid: 'S22', state: 'error', ...base });
		});
	} finally {
		await s.ctx.close();
	}
}

/** Free session: chooser, open set, bar builder, rest (S27, S28, S08). The dataset gets a barbell. */
async function freePass({ theme, w = 360, h = 780 }) {
	if (!['S08', 'S27', 'S28'].some(wantSid)) return;
	const label = `libre ${theme} ${w}`;
	log(label);
	const extra = [
		{
			id: 'bench-barbell',
			at: Date.now() - 1000,
			v: 1,
			type: 'EquipmentChanged',
			payload: {
				equipment: {
					items: [
						...EQUIPMENT.items,
						{
							kind: 'barbell',
							barKg: 20,
							plates: [20, 10, 5, 2.5, 2, 1.25].map((kg) => ({ kg, count: 2 }))
						}
					]
				}
			}
		}
	];
	const s = await openCtx({ dataset: 'regulier', theme, w, h, extra, tag: 'libre' }).catch((e) =>
		miss(label, e.message)
	);
	if (!s) return;
	const { page } = s;
	const base = { theme, w, dataset: 'regulier' };
	try {
		await safe(label, async () => {
			await page.goto('/seance?libre=1');
			await waitTid(page, 'pick-search-input');
			await cap(page, { sid: 'S27', state: 'choix', ...base });
			await page.getByTestId('pick-search-input').fill('développé couché barre');
			await page.getByTestId('pick-found').getByTestId('pick-row').first().click();
			await waitTid(page, 'bar-open');
			await cap(page, { sid: 'S28', state: 'serie-libre', ...base });
			await tapTid(page, 'bar-open');
			await waitTid(page, 'bar-done');
			await cap(page, { sid: 'S08', state: 'monter-la-barre', ...base });
			await tapTid(page, 'bar-done');
			await sleep(500);
			if (await isVis(page, 'set-start')) await tapTid(page, 'set-start');
			await tapTid(page, 'set-done');
			await waitTid(page, 'rest-skip');
			await cap(page, { sid: 'S28', state: 'repos-libre', ...base });
		});
	} finally {
		await s.ctx.close();
	}
}

/** First day: the screens that have nothing to show yet. */
async function emptyPass({ theme, w = 360, h = 780 }) {
	const screens = [
		['S02', '/aujourdhui', 'today'],
		['S12', '/progres', 'progres'],
		['S14', '/journal-coach', 'journal-coach'],
		['S15', '/plan', 'plan'],
		['S17', '/historique', 'historique']
	].filter(([sid]) => wantSid(sid));
	if (!screens.length) return;
	const label = `vides ${theme} ${w}`;
	log(label);
	const s = await openCtx({ dataset: 'j1', theme, w, h, tag: 'vides' }).catch((e) =>
		miss(label, e.message)
	);
	if (!s) return;
	try {
		for (const [sid, route, ready] of screens)
			await safe(`${sid} jour 1 ${theme}`, async () => {
				await gotoScreen(s.page, route, ready);
				await cap(s.page, { sid, state: 'jour-1', theme, w, dataset: 'j1', sheet: true });
			});
	} finally {
		await s.ctx.close();
	}
}

/** Back after a break (S21). */
async function returnPass({ theme, w = 360, h = 780 }) {
	if (!wantSid('S21')) return;
	const s = await openCtx({ dataset: 'retour', theme, w, h, tag: 'retour' }).catch((e) =>
		miss(`S21 ${theme}`, e.message)
	);
	if (!s) return;
	try {
		await safe(`S21 ${theme}`, async () => {
			await gotoScreen(s.page, '/reprise', 'reprise');
			await cap(s.page, { sid: 'S21', state: 'retour', theme, w, dataset: 'retour', sheet: true });
		});
	} finally {
		await s.ctx.close();
	}
}

async function micPrompt({ theme, w = 360, h = 780 }) {
	if (!wantSid('S24')) return;
	const label = `S24 ${theme} ${w}`;
	log(label);
	const s = await openCtx({ dataset: 'regulier', theme, w, h, mic: 'ask', tag: 'S24' }).catch((e) =>
		miss(label, e.message)
	);
	if (!s) return;
	try {
		await safe(label, async () => {
			await startSession(s.page);
			await waitTid(s.page, 'mic-preprompt');
			await cap(s.page, { sid: 'S24', state: 'preprompt', theme, w, dataset: 'regulier' });
			if (theme === 'dark' && w === 360)
				await safe('S24 refus', async () => {
					await tapTid(s.page, 'mic-accept');
					await waitTid(s.page, 'mic-denied', 6000);
					await cap(s.page, { sid: 'S24', state: 'refuse', theme, w, dataset: 'regulier' });
				});
		});
	} finally {
		await s.ctx.close();
	}
}

async function onboardingPass({ theme, w, h }) {
	if (!wantSid('S01')) return;
	const label = `S01 ${theme} ${w}`;
	log(label);
	const s = await openCtx({ dataset: 'vide', theme, w, h, tag: 'S01' }).catch((e) =>
		miss(label, e.message)
	);
	if (!s) return;
	try {
		await safe(label, async () => {
			for (let n = 1; n <= 5; n++) {
				await s.page.goto(`/onboarding?etape=${n}`);
				await waitTid(s.page, 'onboarding').catch(() => {});
				await cap(s.page, {
					sid: 'S01',
					state: `etape${n}`,
					theme,
					w,
					dataset: 'vide',
					expect: '/onboarding'
				});
			}
		});
	} finally {
		await s.ctx.close();
	}
}

// ---------------------------------------------------------------- S00 and special states
async function pwaAssets() {
	if (!wantSid('S00')) return;
	log('S00');
	await safe('S00 icones et manifeste', async () => {
		const c = await browser.newContext({
			viewport: { width: 360, height: 780 },
			deviceScaleFactor: 2,
			baseURL: BASE
		});
		const p = await c.newPage();
		const man = await (await p.request.get(BASE + '/manifest.webmanifest')).json();
		const icons = fs
			.readdirSync(path.join(ROOT, 'static', 'icons'))
			.filter((f) => f.endsWith('.png'));
		const html = `<!doctype html><meta charset=utf-8><body style="margin:0;padding:16px;font:14px sans-serif;background:#11110f;color:#f2ede3">
<h3>static/icons</h3><div style="display:flex;flex-wrap:wrap;gap:12px">${icons
			.map(
				(f) =>
					`<figure style="margin:0"><img src="${BASE}/icons/${f}" style="width:96px;height:96px;background:#444"><figcaption style="font-size:11px">${f}</figcaption></figure>`
			)
			.join('')}</div>
<h3>manifest</h3><pre style="white-space:pre-wrap;font-size:11px">${JSON.stringify(man, null, 2).replace(/</g, '&lt;')}</pre></body>`;
		const f = path.join(WORK, 's00.html');
		fs.writeFileSync(f, html);
		await p.goto(pathToFileURL(f).href);
		await p.waitForFunction(() => [...document.images].every((i) => i.complete));
		const file = 'S00-icones-manifeste-dark-360-regulier.png';
		await p.screenshot({ path: path.join(OUT, file), fullPage: true });
		record(
			{ sid: 'S00', state: 'icones-manifeste', theme: 'dark', w: 360, dataset: 'regulier' },
			file,
			{
				url: BASE + '/manifest.webmanifest',
				note: `theme_color ${man.theme_color}, background ${man.background_color}, ${man.icons?.length ?? 0} icones declarees`
			}
		);
		await c.close();
	});
	miss(
		'S00 bandeau de mise a jour PWA',
		'declenche seulement par un nouveau service worker en attente (build different) ; service workers bloques dans le banc, et src/ ne doit pas etre modifie'
	);
}

async function loadingStates() {
	if (!(wantSid('S02') || wantSid('S12'))) return;
	await safe('chargement', async () => {
		const s = await openCtx({ dataset: 'regulier', theme: 'dark', cpu: 20, tag: 'loading' });
		for (const [sid, route] of [
			['S02', '/aujourdhui'],
			['S12', '/progres']
		]) {
			if (!wantSid(sid)) continue;
			await s.page.goto(route, { waitUntil: 'commit' }).catch(() => {});
			await sleep(60);
			const hasSkeleton = await s.page
				.getByTestId('skeleton')
				.first()
				.isVisible()
				.catch(() => false);
			const file = fileName({
				sid,
				state: 'chargement',
				theme: 'dark',
				w: 360,
				dataset: 'regulier'
			});
			await s.page.screenshot({ path: path.join(OUT, file) });
			record({ sid, state: 'chargement', theme: 'dark', w: 360, dataset: 'regulier' }, file, {
				url: s.page.url(),
				note: hasSkeleton
					? 'squelette visible (CPU x20)'
					: 'pas de squelette visible au moment de la capture (CPU x20)'
			});
		}
		await s.ctx.close();
	});
}

// ---------------------------------------------------------------- contact sheets
async function renderHtml(name, html, outFile, width) {
	const f = path.join(WORK, name);
	fs.writeFileSync(f, html);
	const u = await getUtil();
	await u.setViewportSize({ width, height: 800 });
	await u.goto(pathToFileURL(f).href);
	await u
		.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 30000 })
		.catch(() => {});
	await u.screenshot({ path: path.join(OUT, outFile), fullPage: true });
}
const CSS = `body{margin:0;padding:16px;background:#1a1a1a;color:#eee;font:12px/1.3 -apple-system,Helvetica,sans-serif}h2{margin:20px 0 8px;font-size:15px;border-bottom:1px solid #444}
.g{display:flex;flex-wrap:wrap;gap:10px}figure{margin:0}figcaption{margin-top:3px;font-size:11px;color:#bbb;max-width:var(--w)}img{display:block;border:1px solid #444}`;
const cell = (src, label, w) =>
	`<figure style="--w:${w}px"><img src="${src}" width="${w}"><figcaption>${label}</figcaption></figure>`;

async function sheets() {
	// --only: keep the screens of the previous runs on the sheets
	const fresh = new Set(manifest.map((e) => e.file));
	const kept = ONLY
		? prior.captures.filter((e) => !fresh.has(e.file) && fs.existsSync(path.join(OUT, e.file)))
		: [];
	const entries = [...kept, ...manifest].filter((e) => !e.variant && !e.state.includes('pressed'));
	for (const theme of THEMES) {
		const list = entries
			.filter(
				(e) =>
					e.theme === theme &&
					e.w === 360 &&
					!e.size.startsWith('780') &&
					(e.sheet || e.dataset === 'regulier' || e.dataset === 'vide')
			)
			.sort((a, b) => a.sid.localeCompare(b.sid) || a.state.localeCompare(b.state));
		if (!list.length) continue;
		const html = `<!doctype html><meta charset=utf-8><style>${CSS}</style><body><h2>Tous les ecrans - theme ${theme} - 360x780 - jeu regulier (${list.length} captures)</h2><div class=g>${list.map((e) => cell('../' + e.file, `<b>${e.sid}</b> ${e.state}`, 150)).join('')}</div>`;
		await safe(`planche ecrans ${theme}`, () =>
			renderHtml(`planche-${theme}.html`, html, `planche-ecrans-${theme}.png`, 1600)
		);
	}
	const DS = ['j1', 'regulier', 'veteran', 'retour'];
	const sids = [...new Set(entries.filter((e) => DS.includes(e.dataset)).map((e) => e.sid))];
	for (const sid of sids) {
		const cells = DS.map((d) =>
			entries.find(
				(e) =>
					e.sid === sid &&
					e.dataset === d &&
					e.theme === 'dark' &&
					e.w === 360 &&
					e.state === 'nominal' &&
					e.size === '360x780'
			)
		);
		if (cells.filter(Boolean).length < 2) continue;
		const html = `<!doctype html><meta charset=utf-8><style>${CSS}</style><body><h2>${sid} - meme ecran dans les 4 jeux de donnees (sombre, 360)</h2><div class=g>${DS.map((d, i) => (cells[i] ? cell('../' + cells[i].file, `${d}${cells[i].note ? ' (' + cells[i].note + ')' : ''}`, 280) : `<figure><div style="width:280px;height:200px;border:1px dashed #666;display:flex;align-items:center;justify-content:center;color:#888">${d}: non capture</div></figure>`)).join('')}</div>`;
		await safe(`planche donnees ${sid}`, () =>
			renderHtml(`donnees-${sid}.html`, html, `planche-donnees-${sid}.png`, 1240)
		);
	}
	const kinds = Object.entries(componentIndex);
	if (kinds.length) {
		const html = `<!doctype html><meta charset=utf-8><style>${CSS} img{max-width:340px;height:auto;border:1px solid #555;background:#000}</style><body>${kinds
			.map(
				([k, items]) =>
					`<h2>${k} (${items.length})</h2><div class=g>${items.map((i) => `<figure><img src="../${i.file}" style="max-height:200px;width:auto"><figcaption>${i.label}</figcaption></figure>`).join('')}</div>`
			)
			.join('')}`;
		await safe('planche composants', () =>
			renderHtml('composants.html', html, 'planche-composants.png', 1500)
		);
	}
}

// ---------------------------------------------------------------- outputs
function writeTexts() {
	const lines = [
		'# Textes visibles par ecran (reference: 360, sombre, jeu regulier)',
		'',
		'Source : innerText des noeuds visibles, plus aria-label/title/placeholder. Chaque texte une seule fois par ecran.',
		''
	];
	for (const [k, v] of Object.entries(allTexts()).sort()) {
		lines.push(`## ${k}`, '');
		for (const t of v) lines.push(`- ${t}`);
		lines.push('');
	}
	fs.writeFileSync(path.join(OUT, 'textes.md'), lines.join('\n'));
}
function allTexts() {
	const o = ONLY ? { ...(prior.texts ?? {}) } : {};
	for (const [k, v] of textsBySid) o[k] = v;
	return o;
}

function writeIndex() {
	const rows = [...manifest].sort(
		(a, b) =>
			a.sid.localeCompare(b.sid) ||
			a.state.localeCompare(b.state) ||
			a.theme.localeCompare(b.theme) ||
			a.file.localeCompare(b.file)
	);
	const esc = (s) => String(s).replace(/\|/g, '/');
	const L = [];
	L.push('# Index des captures Helio', '');
	L.push(
		`Genere le ${new Date().toISOString()} - duree ${((Date.now() - T0) / 60000).toFixed(1)} min - ${rows.length} images (${rows.filter((r) => !r.variant).length} captures de base, ${rows.filter((r) => r.variant).length} variantes/pleines pages) - commande: \`node scripts/design-capture.mjs${ONLY ? ' --only ' + [...ONLY].join(',') : ''}${QUICK ? ' --quick' : ''}\``,
		''
	);
	L.push(
		"Vue de reference : 360x780, sombre, jeu `regulier`. Details de chaque mesure dans `mesures.json` (cle = nom du fichier). Seuils : grille.md section 2. Jeu `vide` = aucune donnee (premier lancement). Le jeu J1 correspond a l'etat vide des ecrans de donnees.",
		''
	);
	L.push('## Planches et fichiers', '');
	for (const f of fs
		.readdirSync(OUT)
		.filter((f) => /^(planche-|motion-|parcours-)/.test(f))
		.sort())
		L.push(`- ${f}`);
	L.push('- mesures.json, textes.md, captures.json', '');
	L.push(
		'## Captures',
		'',
		'| fichier | ecran | etat | theme | taille | jeu | mesures hors seuil / notes |',
		'|---|---|---|---|---|---|---|'
	);
	for (const r of rows) {
		const bits = [...r.flags, r.note].filter(Boolean).join('; ');
		L.push(
			`| ${r.file} | ${r.sid} | ${esc(r.state)}${r.variant ? ' (' + r.variant + ')' : ''} | ${r.theme} | ${r.size} | ${r.dataset} | ${esc(bits)} |`
		);
	}
	L.push('', '## Non capture', '');
	const seen = new Set();
	for (const m of missingAll()) {
		const k = m.what + m.why;
		if (seen.has(k)) continue;
		seen.add(k);
		L.push(`- **${m.what}** : ${m.why}`);
	}
	if (!seen.size) L.push('- (rien)');
	if (variantNotes.length) {
		L.push('', '## Police agrandie (130 % / 200 %) : texte coupe ou qui se chevauche', '');
		for (const v of variantNotes) L.push(`- ${v.file} : ${v.note}`);
	}
	if (motionFiles.length) {
		L.push('', '## Bandes de mouvement', '');
		for (const f of motionFiles) L.push(`- ${f.file} : ${f.note}`);
	}
	if (Object.keys(fluidite).length) {
		L.push(
			'',
			'## Fluidite (CPU x4)',
			'',
			'Detail dans `mesures.json` > `fluidite`.',
			'',
			'| mesure | fps | taches longues | decalage (CLS) | INP approx (ms) | seuil |',
			'|---|---|---|---|---|---|'
		);
		for (const [k, v] of Object.entries(fluidite.transitions ?? {}))
			L.push(
				`| ${k} | ${v.fps} | ${v.longTasks} (${v.longTaskMs} ms) | ${v.cls} | ${v.inp ?? ''} | fps>=50, 0 tache, INP<=200 |`
			);
		if (fluidite.coldStart)
			L.push(
				'',
				`Demarrage a froid /aujourdhui (CPU x4) : premier ecran utile ${fluidite.coldStart.firstUseful} ms, FCP ${fluidite.coldStart.fcp} ms, LCP ${fluidite.coldStart.lcp} ms (seuil 1500 ms).`
			);
	}
	if (journeySummaries.length) {
		L.push(
			'',
			'## Parcours',
			'',
			'| parcours | taps | duree (s) | ecrans traverses | image | remarque |',
			'|---|---|---|---|---|---|'
		);
		for (const j of journeySummaries)
			L.push(
				`| ${j.name} | ${j.taps} | ${j.seconds} | ${esc(j.screens.join(' > '))} | ${j.file ?? ''} | ${esc(j.note ?? '')} |`
			);
		if (fluidite.backAndroid) {
			L.push(
				'',
				'### Retour Android (page.goBack) depuis chaque ecran',
				'',
				'| depuis | arrive sur |',
				'|---|---|'
			);
			for (const b of fluidite.backAndroid) L.push(`| ${b.from} | ${b.to} |`);
		}
	}
	L.push('', '## Erreurs console et reseau', '');
	const grouped = new Map();
	for (const c of consoleLog) {
		const k = `${c.kind}: ${c.text}`;
		grouped.set(k, (grouped.get(k) ?? 0) + 1);
	}
	if (!grouped.size) L.push('- aucune erreur console ni exception de page');
	for (const [k, n] of grouped) L.push(`- ${n}x ${esc(k)}`);
	if (blockedHosts.size)
		L.push('', `Requetes externes bloquees par le banc : ${[...blockedHosts].join(', ')}`);
	else L.push('', "Aucune requete externe tentee par l'app.");
	fs.writeFileSync(path.join(OUT, 'index.md'), L.join('\n') + '\n');
}
function missingAll() {
	const prev = ONLY ? (prior.missing ?? []).filter((m) => !ONLY.has(m.what.split(' ')[0])) : [];
	return [...prev, ...missing];
}

function persist() {
	let entries = manifest;
	if (ONLY) {
		const keep = (prior.captures ?? []).filter(
			(e) => !ONLY.has(e.sid) && !manifest.some((n) => n.file === e.file)
		);
		entries = [...keep, ...manifest];
		manifest.length = 0;
		manifest.push(...entries);
	}
	const texts = Object.fromEntries(Object.entries(allTexts()));
	fs.writeFileSync(
		MES_FILE,
		JSON.stringify({ ...mesures, ...(Object.keys(fluidite).length ? { fluidite } : {}) }, null, 1)
	);
	fs.writeFileSync(
		MANIFEST_FILE,
		JSON.stringify(
			{
				captures: manifest,
				missing: missingAll(),
				texts,
				motion: motionFiles,
				journeys: journeySummaries,
				fluidite,
				components: componentIndex,
				variantNotes
			},
			null,
			1
		)
	);
}

// ---------------------------------------------------------------- P0 driver
async function afterReprise({ theme, w, h }) {
	if (!wantSid('S02')) return;
	await safe(`S02 apres reprise ${theme} ${w}`, async () => {
		const s = await openCtx({ dataset: 'retour', theme, w, h, tag: 'reprise' });
		try {
			await s.page.goto('/reprise');
			await waitTid(s.page, 'reprise');
			await tapTid(s.page, 'reprise-back');
			await waitTid(s.page, 'today');
			await cap(s.page, {
				sid: 'S02',
				state: 'apres-reprise',
				theme,
				w,
				dataset: 'retour',
				expect: '/aujourdhui'
			});
		} finally {
			await s.ctx.close();
		}
	});
}

async function stageP0() {
	log('P0');
	const sizes = QUICK
		? [[360, 780]]
		: [
				[360, 780],
				[412, 915]
			];
	for (const theme of THEMES) {
		for (const [w, h] of sizes) {
			if (theme === 'light' && w === 412) continue;
			await staticPass({
				dataset: 'regulier',
				theme,
				w,
				h,
				screens: STATIC,
				extras: theme === 'dark' && w === 360
			});
			await onboardingPass({ theme, w, h });
			await sessionPass({ theme, w, h });
		}
	}
	for (const theme of THEMES) {
		await voicePass({ theme });
		await freePass({ theme });
		await emptyPass({ theme });
		await miniPass({ theme, dataset: 'regulier', kind: 'record' });
		await returnPass({ theme });
	}
	for (const [theme, w, h] of [
		['dark', 360, 780],
		['light', 360, 780],
		['dark', 412, 915]
	]) {
		if (QUICK && !(theme === 'dark' && w === 360)) continue;
		await micPrompt({ theme, w, h });
	}
	await pwaAssets();
	await loadingStates();
	await miniPass({ dataset: 'regulier', kind: 'nominal' });
	if (QUICK) {
		return;
	}
	const dataScreens = STATIC.filter((s) => s.data);
	for (const dataset of ['j1', 'veteran', 'retour']) {
		await staticPass({ dataset, theme: 'dark', w: 360, h: 780, screens: dataScreens });
		await miniPass({ dataset, kind: 'nominal' });
	}
	await afterReprise({ theme: 'dark', w: 360, h: 780 });
	await staticPass({
		dataset: 'retour',
		theme: 'light',
		w: 360,
		h: 780,
		screens: STATIC.filter((s) => s.onlyDataset === 'retour')
	});
	await staticPass({
		dataset: 'retour',
		theme: 'dark',
		w: 412,
		h: 915,
		screens: STATIC.filter((s) => s.onlyDataset === 'retour')
	});
	// the reference views of J1 / veteran for the session screens (data-dependent plans)
	await sessionPass({
		theme: 'dark',
		w: 360,
		h: 780,
		dataset: 'j1',
		want: new Set(['S04', 'S07', 'S23']),
		tag: 'walk-j1'
	});
	await sessionPass({
		theme: 'dark',
		w: 360,
		h: 780,
		dataset: 'veteran',
		want: new Set(['S04', 'S07', 'S23']),
		tag: 'walk-veteran'
	});
}

async function main() {
	browser = await chromium.launch({ channel: 'msedge', headless: true });
	if (ONLY) {
		Object.assign(fluidite, prior.fluidite ?? {});
		motionFiles.push(...(prior.motion ?? []));
		journeySummaries.push(...(prior.journeys ?? []));
		Object.assign(componentIndex, prior.components ?? {});
		variantNotes.push(...(prior.variantNotes ?? []));
	}
	try {
		if (STAGES.has('p0')) await stageP0();
		if (STAGES.has('p1') && typeof stageP1 === 'function') await stageP1();
		if (STAGES.has('p2') && typeof stageP2 === 'function') await stageP2();
	} finally {
		await sheets().catch((e) => miss('planches', e.message));
		writeTexts();
		persist();
		writeIndex();
		await browser.close();
		log(
			`done: ${manifest.length} images, ${missing.length} manques, ${consoleLog.length} erreurs console`
		);
	}
}

// ---------------------------------------------------------------- P1: motion strips
async function stripImage(name, bufs, labels, note, cols = 8, frameW = 180) {
	const html = `<!doctype html><meta charset=utf-8><style>${CSS} .g{gap:6px}img{width:${frameW}px;border:1px solid #666}figcaption{max-width:${frameW}px}</style><body style="padding:8px"><div class=g>${bufs
		.map(
			(b, i) =>
				`<figure><img src="data:image/jpeg;base64,${b.toString('base64')}"><figcaption>${labels[i]}</figcaption></figure>`
		)
		.join('')}</div>`;
	const file = `motion-${name}.png`;
	await renderHtml(`motion-${name}.html`, html, file, cols * (frameW + 12) + 16);
	motionFiles.push({ file, note });
	log('motion', name);
}

/** Samples `n` screenshots evenly over `spanMs` while `act` runs. Animations slowed to `rate` through CDP. */
async function motionStrip(page, cdp, name, note, act, { span = 4000, n = 8, rate = 0.1 } = {}) {
	await cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
	const bufs = [];
	const labels = [];
	const t0 = Date.now();
	const running = Promise.resolve()
		.then(act)
		.catch((e) => miss(`motion ${name} action`, e.message));
	const iv = span / n;
	for (let i = 0; i < n; i++) {
		const wait = t0 + i * iv - Date.now();
		if (wait > 0) await sleep(wait);
		const at = Date.now() - t0;
		bufs.push(await page.screenshot({ type: 'jpeg', quality: 70 }));
		labels.push(`#${i + 1} t=${Math.round(at * rate)} ms`);
	}
	await running;
	await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
	await stripImage(name, bufs, labels, note);
}
const clickJs = (page, tid) =>
	page
		.getByTestId(tid)
		.first()
		.evaluate((el) => el.click());

/** One forward step of a session: used to walk to a given state without caring what the plan contains. */
async function advanceOne(page) {
	if (await isVis(page, 'transition-screen'))
		return tapTid(page, 'rest-skip').then(() => sleep(400));
	if (await isVis(page, 'hold-screen')) return runHold(page);
	if (await isVis(page, 'side-switch')) {
		if (await isVis(page, 'side-go')) await tapTid(page, 'side-go');
		else await sleep(1200);
		return;
	}
	if (await isVis(page, 'rest-hand')) return tapTid(page, 'rest-skip').then(() => sleep(350));
	if (await isVis(page, 'set-hand')) return tapTid(page, 'set-done').then(() => sleep(450));
	await sleep(300);
}

async function motionSuite() {
	log('P1 motion');
	const s = await openCtx({ dataset: 'regulier', theme: 'dark', dsf: 1, tag: 'motion' }).catch(
		(e) => miss('motion', e.message)
	);
	if (!s) return;
	const { page } = s;
	const cdp = await s.ctx.newCDPSession(page);
	await cdp.send('Animation.enable');
	try {
		await safe('motion session', async () => {
			await startSession(page);
			await untilSetHand(page);
			await sleep(600);
			await safe('motion set-validee', () =>
				motionStrip(
					page,
					cdp,
					'serie-validee-vers-repos',
					'Serie faite : ecran de saisie vers repos (animations x0,1)',
					() => clickJs(page, 'set-done')
				)
			);
			await waitTid(page, 'rest-hand');
			await sleep(1500);
			await safe('motion repos-suivante', () =>
				motionStrip(
					page,
					cdp,
					'repos-vers-serie-suivante',
					'Passer le repos : repos vers serie suivante (x0,1)',
					() => clickJs(page, 'rest-skip')
				)
			);
			await waitTid(page, 'set-hand');
			await sleep(1500);
			await safe('motion feuille', async () => {
				await motionStrip(
					page,
					cdp,
					'feuille-ouverture',
					'Ouverture de la feuille Plus (x0,1)',
					() => clickJs(page, 'more')
				);
				await sleep(1200);
				await motionStrip(
					page,
					cdp,
					'feuille-fermeture',
					'Fermeture de la feuille Plus (x0,1)',
					() =>
						page
							.getByTestId('sheet-close')
							.last()
							.evaluate((el) => el.click())
				);
				await sleep(1500);
			});
			await safe('motion maintien-pose', async () => {
				await backToSet(page);
				await setPosture(page, 'posed');
				await waitTid(page, 'set-posed');
				await sleep(2300);
				const box = await page.getByTestId('set-posed').boundingBox();
				await motionStrip(
					page,
					cdp,
					'validation-par-maintien-posee',
					"Maintien (300 ms) sur l'ecran pose, temps reel (les minuteries JS ne sont pas ralenties)",
					async () => {
						await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
						await page.mouse.down();
						await sleep(520);
						await page.mouse.up();
					},
					{ span: 900, n: 8, rate: 1 }
				);
				await sleep(2300);
				await setPosture(page, 'hand');
				await sleep(800);
			});
			await safe('motion transition-exercice', async () => {
				for (let g = 0; g < 60; g++) {
					const txt =
						(await page
							.getByTestId('set-hand')
							.first()
							.textContent({ timeout: 1000 })
							.catch(() => '')) ?? '';
					const m = txt.match(/Série\s+(\d+)\/(\d+)/);
					if (m && m[1] === m[2]) break;
					await advanceOne(page);
				}
				await sleep(800);
				await motionStrip(
					page,
					cdp,
					'transition-exercice-entree',
					"Derniere serie d'un exercice vers l'ecran de transition S23 (x0,1)",
					() => clickJs(page, 'set-done'),
					{ span: 4500 }
				);
				for (let g = 0; g < 25 && !(await isVis(page, 'transition-screen')); g++) {
					if (await isVis(page, 'rest-hand')) await tapTid(page, 'rest-skip');
					else await sleep(300);
				}
				if (await isVis(page, 'transition-screen')) {
					await sleep(1500);
					await motionStrip(
						page,
						cdp,
						'transition-exercice-sortie',
						"Passer l'ecran de transition S23 vers la premiere serie suivante (x0,1)",
						() => clickJs(page, 'rest-skip'),
						{ span: 4500 }
					);
				}
				await sleep(1500);
			});
			await safe('motion fin-seance', async () => {
				await backToSet(page);
				await tapTid(page, 'pause');
				await waitTid(page, 'pause-sheet');
				await sleep(1200);
				await motionStrip(
					page,
					cdp,
					'fin-de-seance-vers-bilan',
					'Finir maintenant : seance vers bilan S11 (x0,1)',
					() => clickJs(page, 'pause-finish'),
					{ span: 6000 }
				);
			});
		});
	} finally {
		await s.ctx.close();
	}
	// record stamp: heavier set, then finish
	await safe('motion record', async () => {
		const r = await openCtx({ dataset: 'regulier', theme: 'dark', dsf: 1, tag: 'motion-record' });
		const c2 = await r.ctx.newCDPSession(r.page);
		await c2.send('Animation.enable');
		try {
			await startSession(r.page);
			await waitTid(r.page, 'set-hand');
			for (let i = 0; i < 5; i++)
				await r.page
					.getByTestId('stepper-inc')
					.first()
					.click({ timeout: 1500 })
					.catch(() => {});
			await tapTid(r.page, 'set-done');
			await waitTid(r.page, 'rest-hand');
			await tapTid(r.page, 'pause');
			await waitTid(r.page, 'pause-sheet');
			await sleep(800);
			await motionStrip(
				r.page,
				c2,
				'record-tampon',
				'Bilan avec un record : arrivee du tampon Record (x0,1)',
				() => clickJs(r.page, 'pause-finish'),
				{ span: 6000 }
			);
		} finally {
			await r.ctx.close();
		}
	});
	await safe('motion onglet et retour', async () => {
		const r = await openCtx({ dataset: 'regulier', theme: 'dark', dsf: 1, tag: 'motion-nav' });
		const c2 = await r.ctx.newCDPSession(r.page);
		await c2.send('Animation.enable');
		try {
			await r.page.goto('/aujourdhui');
			await waitTid(r.page, 'today');
			await sleep(800);
			await motionStrip(
				r.page,
				c2,
				'changement-onglet',
				"Onglet Aujourd'hui vers Progres (x0,1)",
				() => clickJs(r.page, 'tab-progres'),
				{ span: 4000 }
			);
			await waitTid(r.page, 'progres');
			await sleep(800);
			await tapTid(r.page, 'link-historique');
			await waitTid(r.page, 'historique');
			await sleep(800);
			await motionStrip(
				r.page,
				c2,
				'retour-arriere',
				'Retour arriere (goBack) de Historique vers Progres (x0,1)',
				() => r.page.goBack(),
				{ span: 4000 }
			);
		} finally {
			await r.ctx.close();
		}
	});
}

async function stageP1() {
	if (ONLY && !([...ONLY].some((x) => x.startsWith('MOTION')) || ONLY.size === 0)) {
		// motion strips are not tied to a screen id: run them only on full runs or with --only MOTION
		return;
	}
	await motionSuite();
}

// ---------------------------------------------------------------- P2: fluidity (CPU x4)
const FX_INIT = () => {
	const fx = (window.__fx = {
		frames: 0,
		t0: performance.now(),
		long: [],
		cls: 0,
		ev: [],
		on: true
	});
	const loop = () => {
		if (!fx.on) return;
		fx.frames++;
		requestAnimationFrame(loop);
	};
	requestAnimationFrame(loop);
	const obs = (type, cb, extra = {}) => {
		try {
			new PerformanceObserver((l) => l.getEntries().forEach(cb)).observe({
				type,
				buffered: false,
				...extra
			});
		} catch {
			/* unsupported */
		}
	};
	obs('longtask', (e) => fx.long.push(e.duration));
	obs('layout-shift', (e) => {
		if (!e.hadRecentInput) fx.cls += e.value;
	});
	obs('event', (e) => fx.ev.push(e.duration), { durationThreshold: 16 });
};
async function fxMeasure(page, name, act, windowMs = 900) {
	await page.evaluate(() => {
		const fx = window.__fx;
		fx.frames = 0;
		fx.t0 = performance.now();
		fx.long = [];
		fx.cls = 0;
		fx.ev = [];
	});
	await act();
	await sleep(windowMs);
	const r = await page.evaluate(() => {
		const fx = window.__fx;
		return {
			frames: fx.frames,
			ms: performance.now() - fx.t0,
			long: fx.long,
			cls: fx.cls,
			ev: fx.ev
		};
	});
	(fluidite.transitions ??= {})[name] = {
		fps: Math.round((r.frames / r.ms) * 1000),
		frames: r.frames,
		windowMs: Math.round(r.ms),
		longTasks: r.long.length,
		longTaskMs: Math.round(r.long.reduce((a, b) => a + b, 0)),
		cls: Math.round(r.cls * 1000) / 1000,
		inp: r.ev.length ? Math.round(Math.max(...r.ev)) : null
	};
	log('fluidite', name, JSON.stringify(fluidite.transitions[name]));
}

async function fluiditySuite() {
	log('P2 fluidity');
	const s = await openCtx({
		dataset: 'regulier',
		theme: 'dark',
		dsf: 1,
		cpu: 4,
		tag: 'fluidite'
	}).catch((e) => miss('fluidite', e.message));
	if (!s) return;
	const { page } = s;
	await page.addInitScript(FX_INIT);
	fluidite.cpuThrottle = 4;
	try {
		await safe('fluidite parcours', async () => {
			await page.goto('/aujourdhui');
			await waitTid(page, 'today');
			await page.evaluate(FX_INIT);
			await fxMeasure(page, 'tap Demarrer (aujourdhui vers seance)', () => tapTid(page, 'start'));
			await waitTid(page, 'set-hand');
			await page.evaluate(FX_INIT);
			await sleep(500);
			await fxMeasure(page, 'serie faite vers repos', () => tapTid(page, 'set-done'));
			await waitTid(page, 'rest-hand');
			await fxMeasure(page, 'repos vers serie suivante', () => tapTid(page, 'rest-skip'));
			await waitTid(page, 'set-hand');
			await sleep(500);
			await fxMeasure(page, 'ouverture feuille Plus', () => tapTid(page, 'more'));
			await fxMeasure(page, 'fermeture feuille', () =>
				page.getByTestId('sheet-close').last().click()
			);
			await sleep(400);
			await backToSet(page);
			await setPosture(page, 'posed');
			await waitTid(page, 'set-posed');
			await sleep(2300);
			await fxMeasure(page, 'validation par maintien (pose)', async () => {
				const box = await page.getByTestId('set-posed').boundingBox();
				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
				await page.mouse.down();
				await sleep(450);
				await page.mouse.up();
			});
			await sleep(2300);
			await setPosture(page, 'hand');
			await sleep(600);
			for (let g = 0; g < 60; g++) {
				const txt =
					(await page
						.getByTestId('set-hand')
						.first()
						.textContent({ timeout: 1000 })
						.catch(() => '')) ?? '';
				const m = txt.match(/Série\s+(\d+)\/(\d+)/);
				if (m && m[1] === m[2]) break;
				await advanceOne(page);
			}
			await sleep(600);
			await fxMeasure(page, 'derniere serie vers transition S23', () => tapTid(page, 'set-done'));
			for (let g = 0; g < 25 && !(await isVis(page, 'transition-screen')); g++) {
				if (await isVis(page, 'rest-hand')) await tapTid(page, 'rest-skip');
				else await sleep(300);
			}
			if (await isVis(page, 'transition-screen'))
				await fxMeasure(page, 'sortie de transition S23', () => tapTid(page, 'rest-skip'));
			await backToSet(page);
			await tapTid(page, 'pause');
			await waitTid(page, 'pause-sheet');
			await sleep(500);
			await fxMeasure(page, 'fin de seance vers bilan', () => tapTid(page, 'pause-finish'), 1400);
		});
	} finally {
		await s.ctx.close();
	}
	await safe('fluidite navigation', async () => {
		const n = await openCtx({
			dataset: 'regulier',
			theme: 'dark',
			dsf: 1,
			cpu: 4,
			tag: 'fluidite-nav'
		});
		await n.page.addInitScript(FX_INIT);
		try {
			await n.page.goto('/aujourdhui');
			await waitTid(n.page, 'today');
			await n.page.evaluate(FX_INIT);
			await fxMeasure(n.page, "changement d'onglet (Progres)", () => tapTid(n.page, 'tab-progres'));
			await waitTid(n.page, 'progres');
			await tapTid(n.page, 'link-historique');
			await waitTid(n.page, 'historique');
			await n.page.evaluate(FX_INIT);
			await fxMeasure(n.page, 'retour arriere', () => n.page.goBack());
		} finally {
			await n.ctx.close();
		}
	});
	// cold start
	await safe('demarrage a froid', async () => {
		const c = await openCtx({ dataset: 'regulier', theme: 'dark', dsf: 1, tag: 'froid' });
		await c.page.close();
		const p = await c.ctx.newPage();
		await p.addInitScript(() => {
			new MutationObserver(() => {
				if (!window.__ttf && document.querySelector('[data-testid=session-card]'))
					window.__ttf = performance.now();
			}).observe(document, { childList: true, subtree: true });
			window.__lcp = 0;
			try {
				new PerformanceObserver((l) =>
					l.getEntries().forEach((e) => (window.__lcp = e.startTime))
				).observe({ type: 'largest-contentful-paint', buffered: true });
			} catch {
				/* unsupported */
			}
		});
		const cdp = await c.ctx.newCDPSession(p);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
		await p.goto('/aujourdhui', { waitUntil: 'commit' });
		await waitTid(p, 'session-card', 15000);
		await sleep(2500);
		const r = await p.evaluate(() => ({
			firstUseful: window.__ttf ?? null,
			lcp: window.__lcp,
			fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null
		}));
		fluidite.coldStart = {
			firstUseful: Math.round(r.firstUseful ?? 0),
			lcp: Math.round(r.lcp),
			fcp: Math.round(r.fcp ?? 0),
			note: 'CPU x4, cache HTTP vide, service worker bloque (donc pire cas)'
		};
		log('cold start', JSON.stringify(fluidite.coldStart));
		await c.ctx.close();
	});
}

// ---------------------------------------------------------------- P2: journeys
async function journey({ name, dataset = 'regulier', mic = 'later', note = '' }, body) {
	log('parcours', name);
	const s = await openCtx({ dataset, theme: 'dark', dsf: 1, mic, tag: 'parcours' }).catch((e) =>
		miss(`parcours ${name}`, e.message)
	);
	if (!s) return;
	const { page } = s;
	const frames = [];
	const labels = [];
	const screens = [];
	let taps = 0;
	let voice = 0;
	const t0 = Date.now();
	const J = {
		page,
		async tap(label, fn, kind = 'tap') {
			if (frames.length >= 96) return fn();
			const at = Date.now();
			await fn();
			await sleep(350);
			if (kind === 'tap') taps++;
			else if (kind === 'voice') voice++;
			frames.push(await page.screenshot({ type: 'jpeg', quality: 65 }));
			const p = new URL(page.url()).pathname;
			if (screens[screens.length - 1] !== p) screens.push(p);
			labels.push(`${frames.length}. ${label} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
			void at;
		},
		nav: (label, fn) => J.tap(label, fn, 'nav')
	};
	try {
		await safe(`parcours ${name}`, () => body(J));
	} finally {
		if (frames.length) {
			const file = `parcours-${name}.png`;
			await safe(`parcours ${name} image`, async () => {
				const html = `<!doctype html><meta charset=utf-8><style>${CSS} .g{gap:6px}img{width:110px;border:1px solid #666}figcaption{max-width:110px;font-size:10px}</style><body style="padding:8px"><div class=g>${frames
					.map(
						(b, i) =>
							`<figure><img src="data:image/jpeg;base64,${b.toString('base64')}"><figcaption>${labels[i]}</figcaption></figure>`
					)
					.join('')}</div>`;
				await renderHtml(`parcours-${name}.html`, html, file, 10 * 122 + 16);
			});
			journeySummaries.push({
				name,
				taps,
				voice,
				seconds: Math.round((Date.now() - t0) / 1000),
				screens,
				file,
				note: [note, voice ? `${voice} enonces vocaux (hors taps)` : ''].filter(Boolean).join('; ')
			});
		}
		await s.ctx.close();
	}
}

async function sets(J, until, max = 60) {
	for (let g = 0; g < max; g++) {
		if (await until()) return;
		const p = J.page;
		if (await isVis(p, 'transition-screen'))
			await J.tap('passer la transition', () => tapTid(p, 'rest-skip'));
		else if (await isVis(p, 'hold-screen')) await J.tap('maintenir (chrono)', () => runHold(p));
		else if (await isVis(p, 'side-switch'))
			await J.tap('changer de cote', async () =>
				(await isVis(p, 'side-go')) ? tapTid(p, 'side-go') : sleep(1500)
			);
		else if (await isVis(p, 'rest-hand'))
			await J.tap('passer le repos', () => tapTid(p, 'rest-skip'));
		else if (await isVis(p, 'set-hand')) await J.tap('serie faite', () => tapTid(p, 'set-done'));
		else await sleep(400);
	}
}

async function journeys() {
	await journey(
		{
			name: 'premier-lancement',
			dataset: 'vide',
			note: "de l'onboarding a la fin de la premiere seance (coach, 4 jours, 30 min)"
		},
		async (J) => {
			const p = J.page;
			await J.nav("ouverture de l'app", () => p.goto('/'));
			await p.waitForURL(/onboarding/, { timeout: 8000 }).catch(() => {});
			await J.tap('objectif', () => tapTid(p, 'goal-hypertrophy'));
			await J.tap('experience', () => tapTid(p, 'exp-intermediate'));
			await J.tap('materiel : halteres', () => tapTid(p, 'eq-dumbbells-toggle'));
			await J.tap('materiel : barre', () => tapTid(p, 'eq-pullup-toggle'));
			await J.tap('continuer', () => tapTid(p, 'continue'));
			await J.tap('jour', () => tapTid(p, 'day-1'));
			await J.tap('duree', () => tapTid(p, 'min-30'));
			await J.tap('continuer', () => tapTid(p, 'continue'));
			await waitTid(p, 'ton-plan');
			await J.tap("C'est parti", () => tapTid(p, 'start'));
			await waitTid(p, 'today');
			await J.tap('Demarrer', () => tapTid(p, 'start'));
			await waitTid(p, 'set-hand');
			await sets(J, async () => p.url().includes('/bilan'), 70);
			if (!p.url().includes('/bilan')) {
				await backToSet(p);
				await J.tap('pause', () => tapTid(p, 'pause'));
				await J.tap('finir maintenant', () => tapTid(p, 'pause-finish'));
			}
			await waitTid(p, 'bilan');
			await J.tap('ressenti : correct', () => tapTid(p, 'feel-ok'));
		}
	);
	await journey({ name: 'seance-habituelle', note: 'deux premiers exercices' }, async (J) => {
		const p = J.page;
		await J.nav("Aujourd'hui", () => p.goto('/aujourdhui'));
		await waitTid(p, 'today');
		await J.tap('Demarrer', () => tapTid(p, 'start'));
		await waitTid(p, 'set-hand');
		let transitions = 0;
		await sets(
			J,
			async () => {
				if (await isVis(p, 'transition-screen')) {
					transitions++;
					if (transitions >= 2) return true;
				}
				return false;
			},
			40
		);
	});
	await journey({ name: 'retour-apres-absence', dataset: 'retour' }, async (J) => {
		const p = J.page;
		await J.nav('ouverture', () => p.goto('/aujourdhui'));
		await waitTid(p, 'reprise');
		await J.tap('Reprendre', () => tapTid(p, 'reprise-go'));
		await waitTid(p, 'set-hand');
		await sets(
			J,
			async () => (await isVis(p, 'rest-hand')) || (await isVis(p, 'transition-screen')),
			6
		);
		await sets(J, async () => false, 3);
	});
	await journey({ name: 'remplacer-exercice' }, async (J) => {
		const p = J.page;
		await J.nav("Aujourd'hui", () => p.goto('/aujourdhui'));
		await waitTid(p, 'today');
		await J.tap('Demarrer', () => tapTid(p, 'start'));
		await waitTid(p, 'set-hand');
		await J.tap('Plus', () => tapTid(p, 'more'));
		await J.tap('Remplacer', () => tapTid(p, 'replace'));
		await waitTid(p, 'replace-sheet');
		await J.tap('motif : pas envie', () => tapTid(p, 'reason-not_today'));
		await J.tap('choisir une alternative', () => tapTid(p, 'alt-row'));
		await sleep(600);
		await J.nav('retour a la serie', async () => {
			if (!(await isVis(p, 'set-hand'))) await backToSet(p);
		});
	});
	await journey(
		{ name: 'corriger-erreur-voix', mic: 'granted', note: 'voix simulee (fake engine)' },
		async (J) => {
			const p = J.page;
			await J.nav("Aujourd'hui", () => p.goto('/aujourdhui'));
			await waitTid(p, 'today');
			await J.tap('Demarrer', () => tapTid(p, 'start'));
			await waitTid(p, 'set-hand');
			await p.waitForFunction(() => !!window.__helioFakeVoice && !!window.__helioFakePosture);
			await J.nav('poser le telephone', () => setPosture(p, 'posed'));
			await waitTid(p, 'set-posed');
			const nums = 'un deux trois quatre cinq six sept huit neuf dix onze douze';
			await J.tap('compte a voix haute', () => say(p, nums), 'voice');
			await J.tap('« stop »', () => say(p, `${nums} stop`, true), 'voice');
			await waitTid(p, 'rest-posed').catch(() => {});
			await J.tap('« non onze »', () => say(p, 'non onze', true), 'voice');
			await J.tap('« go »', () => say(p, 'go', true), 'voice');
		}
	);
	await journey({ name: 'consulter-progres' }, async (J) => {
		const p = J.page;
		await J.nav("Aujourd'hui", () => p.goto('/aujourdhui'));
		await waitTid(p, 'today');
		await J.tap('onglet Progres', () => tapTid(p, 'tab-progres'));
		await waitTid(p, 'progres');
		await J.tap('exercice : squat', () => tapTid(p, 'pill-goblet-squat'));
		await J.tap('voir en tableau', () => tapTid(p, 'q-progress-table'));
		await J.tap('Historique', () => tapTid(p, 'link-historique'));
		await J.tap('une seance', () => tapTid(p, 'session-row'));
	});
	await journey({ name: 'changer-reglage' }, async (J) => {
		const p = J.page;
		await J.nav("Aujourd'hui", () => p.goto('/aujourdhui'));
		await waitTid(p, 'today');
		await J.tap('avatar : Reglages', () => tapTid(p, 'avatar'));
		await waitTid(p, 'reglages');
		await J.tap('groupe Affichage', async () => {
			const d = p.getByTestId('group-affichage');
			if (!(await d.evaluate((el) => el.open))) await tapTid(p, 'group-affichage-summary');
		});
		await J.tap('theme clair', () => tapTid(p, 'theme-light'));
		await J.tap('retour', () => tapTid(p, 'back'));
	});
}

async function backAndroid() {
	log('retour Android');
	const s = await openCtx({ dataset: 'regulier', theme: 'dark', dsf: 1, tag: 'back' }).catch((e) =>
		miss('retour android', e.message)
	);
	if (!s) return;
	const { page } = s;
	const rows = [];
	const fromTab = (tid, ready) => async () => {
		await tapTid(page, tid);
		await waitTid(page, ready);
	};
	const cases = [
		['/progres (onglet)', fromTab('tab-progres', 'progres')],
		['/plan (onglet)', fromTab('tab-plan', 'plan')],
		[
			'/historique',
			async () => {
				await fromTab('tab-progres', 'progres')();
				await tapTid(page, 'link-historique');
				await waitTid(page, 'historique');
			}
		],
		[
			'/bibliotheque',
			async () => {
				await fromTab('tab-progres', 'progres')();
				await tapTid(page, 'link-bibliotheque');
				await waitTid(page, 'bibliotheque');
			}
		],
		[
			'/reglages (avatar)',
			async () => {
				await tapTid(page, 'avatar');
				await waitTid(page, 'reglages');
			}
		],
		[
			'/preparer',
			async () => {
				await tapTid(page, 'prepare');
				await waitTid(page, 'session-sheet');
			}
		],
		[
			'/test-voix',
			async () => {
				await tapTid(page, 'avatar');
				await waitTid(page, 'reglages');
				await page.evaluate(() =>
					document.querySelectorAll('details').forEach((d) => (d.open = true))
				);
				await tapTid(page, 'link-voice-test');
				await waitTid(page, 'test-voix');
			}
		],
		[
			'/seance (apres Demarrer)',
			async () => {
				await tapTid(page, 'start');
				await waitTid(page, 'set-hand');
			}
		],
		[
			'/seance/remplacer',
			async () => {
				await tapTid(page, 'start');
				await waitTid(page, 'set-hand');
				await tapTid(page, 'more');
				await tapTid(page, 'replace');
				await waitTid(page, 'replace-sheet');
			}
		],
		[
			'/seance/bilan',
			async () => {
				await tapTid(page, 'start');
				await waitTid(page, 'set-hand');
				await tapTid(page, 'set-done');
				await waitTid(page, 'rest-hand');
				await finishViaPause(page);
			}
		]
	];
	try {
		for (const [from, via] of cases) {
			await safe(`retour android ${from}`, async () => {
				await page.goto('/aujourdhui');
				await waitTid(page, 'today');
				await via();
				const at = new URL(page.url()).pathname;
				await page.goBack().catch(() => {});
				await sleep(900);
				const to = new URL(page.url()).pathname;
				const sheet = (await isVis(page, 'pause-sheet')) ? ' (feuille Pause ouverte)' : '';
				rows.push({ from: `${from} [${at}]`, to: to + sheet });
				if (to.includes('/seance') && !to.includes('/bilan')) {
					// leave the running session before the next case so that it does not auto-resume
					await backToSet(page).catch(() => {});
					await tapTid(page, 'pause').catch(() => {});
					await tapTid(page, 'pause-abandon').catch(() => {});
					await sleep(600);
				}
			});
		}
	} finally {
		fluidite.backAndroid = rows;
		await s.ctx.close();
	}
}

async function stageP2() {
	if (ONLY && ![...ONLY].some((x) => x.startsWith('MOTION') || x.startsWith('P2'))) {
		await sessionPass({
			theme: 'dark',
			w: 780,
			h: 360,
			want: new Set(['S05', 'S06', 'S07P']),
			landscape: true,
			tag: 'paysage'
		});
		return;
	}
	await sessionPass({
		theme: 'dark',
		w: 780,
		h: 360,
		want: new Set(['S05', 'S06', 'S07P']),
		landscape: true,
		tag: 'paysage'
	});
	await fluiditySuite();
	await journeys();
	await backAndroid();
}
main().catch((e) => {
	console.error(e);
	process.exit(1);
});
