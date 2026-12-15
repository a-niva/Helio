// Test fonctionnel du prototype de séance v3 (mockups/prototype.html), via le protocole DevTools de Chrome, sans dépendance.
// Usage : node helio-ux-v3/acceptance/prototype.test.mjs [chemin/vers/prototype.html]
// Chrome : détecté automatiquement (macOS, Linux) ou via la variable CHROME. Node ≥ 22 (WebSocket natif).
// Résultat de référence (15/12/2026) : 17 scénarios sur 17.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const file = resolve(process.argv[2] || join(here, '../mockups/prototype.html'));
const CHROMES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const bin = CHROMES.find((p) => existsSync(p));
if (!bin) { console.error('Chrome introuvable : définir CHROME=/chemin/vers/chrome'); process.exit(2); }
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(bin, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, '--window-size=500,900', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'helio-')), 'file://' + file], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find((t) => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;
const say = (t) => ev(`(()=>{const b=[...document.querySelectorAll('[data-say]')].find(b=>b.dataset.say===${JSON.stringify(t)});b.click();return true})()`);
const state = () => ev(`({phase:ph.dataset.phase,posture:ph.dataset.posture,cur,done:done.map(d=>d.r),counter:document.getElementById(ph.dataset.posture==='posed'?'cntPosed':'cntHand').textContent,toast:!document.getElementById('toast').hidden,toastTxt:document.getElementById('ttxt').textContent})`);
let fails = 0; const check = (name, ok, detail) => { console.log((ok ? 'OK    ' : 'ÉCHEC ') + name + (ok ? '' : '  → ' + JSON.stringify(detail))); if (!ok) fails++; };
await sleep(800);
let s = await state(); check('état initial : série, en main, valeur prévue 14 en gris', s.phase === 'set' && s.counter === '14' && s.cur === 0, s);
await say('un deux trois'); s = await state(); check('« un deux trois » → compteur 3', s.cur === 3 && s.counter === '3', s);
await say('quatre cinq six huit'); s = await state(); check('« quatre cinq six huit » → 7 comblé, compteur 8', s.cur === 8, s);
await say('cette'); s = await state(); check('« cette » quand 9 est attendu → ignoré', s.cur === 8, s);
await say('stop'); await sleep(500); s = await state(); check('« stop » → repos, série 1 = 8, bandeau « Série 1 · 8 reps »', s.phase === 'rest' && s.done[0] === 8 && s.toast && s.toastTxt === 'Série 1 · 8 reps', s);
await say('non onze'); s = await state(); check('« non onze » → total corrigé à 11, toujours en repos', s.phase === 'rest' && s.done[0] === 11, s);
await say('annule'); await sleep(500); s = await state(); check('« annule » → retour en série, compteur 11', s.phase === 'set' && s.cur === 11 && s.done.length === 0, s);
await ev(`document.getElementById('done').click()`); await sleep(500); s = await state(); check('tap « Série faite » → repos', s.phase === 'rest' && s.done[0] === 11, s);
await say('go'); await sleep(500); s = await state(); check('« go » → série 2', s.phase === 'set' && s.done.length === 1 && s.counter === '14', s);
await ev(`document.getElementById('pose').click()`); await sleep(500); s = await state(); check('bascule en posé', s.posture === 'posed', s);
// Appui maintenu : < 1,5 s après bascule → ignoré
const press = async (ms) => { const r = await ev(`(()=>{const b=document.getElementById('holdSet').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+40}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(ms);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await sleep(400); };
await press(400); s = await state(); check('appui de 400 ms dans les 1,5 s après bascule → ignoré', s.phase === 'set', s);
await sleep(1600);
await press(150); s = await state(); check('appui de 150 ms → rien', s.phase === 'set', s);
await press(450); s = await state(); check('appui de 450 ms → série validée', s.phase === 'rest' && s.done.length === 2, s);
s = await ev(`document.querySelector('#restPosed').offsetParent!==null && document.getElementById('restP').textContent`); check('repos posé affiché avec le temps restant', typeof s === 'string' && /^0:\d\d$/.test(s), s);
s = await ev(`getComputedStyle(document.getElementById('toast')).height`); check('bandeau Annuler posé : 88 px', s === '88px', s);
await ev(`document.getElementById('offline').click()`); await sleep(200);
s = await ev(`!document.getElementById('banner').hidden && document.getElementById('vtxt').textContent`); check('hors ligne → bandeau + « VOIX COUPÉE »', s === 'VOIX COUPÉE', s);
await ev(`(()=>{rest=1;render();return 1})()`); await sleep(1700); s = await state(); check('fin de repos naturelle → série suivante', s.phase === 'set' && s.done.length === 2, s);
console.log(fails ? `\n${fails} échec(s)` : '\nTous les scénarios passent');
ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
