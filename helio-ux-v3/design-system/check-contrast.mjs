// Vérifie les contrastes WCAG des paires de jetons de tokens.css, dans les deux thèmes.
// Usage : node helio-ux-v3/design-system/check-contrast.mjs   (aucune dépendance)
// Destination possible : test Vitest de L3b (même logique, lecture de tokens.css).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('./tokens.css', import.meta.url)), 'utf8');

function block(selector) {
  const i = css.indexOf(selector + ' {');
  const body = css.slice(i, css.indexOf('\n}', i));
  const vars = {};
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}
const dark = block(':root');
const light = { ...dark, ...block('[data-theme="light"]') };

function resolve(vars, v, depth = 0) {
  const m = /^var\(--([\w-]+)\)$/.exec(v);
  return m && depth < 5 ? resolve(vars, vars[m[1]], depth + 1) : v;
}
function lum(hex) {
  const n = hex.replace('#', '');
  return [0, 2, 4]
    .map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// [texte, fond, minimum, rôle]
const PAIRS = [
  ['bone', 'floor', 7, 'texte principal'],
  ['bone', 'posed', 7, 'chiffres en posture posée'],
  ['bone', 'slab', 7, 'texte principal sur feuille'],
  ['dust', 'floor', 7, 'texte secondaire'],
  ['dust-on-slab', 'slab', 7, 'texte secondaire sur feuille'],
  ['coach', 'floor', 7, 'valeurs du coach'],
  ['coach', 'slab', 4.5, 'valeurs du coach sur feuille (≥ 24 px)'],
  ['caution', 'floor', 7, 'avertissement'],
  ['pr-text', 'floor', 7, 'texte rouge < 24 px'],
  ['pr', 'floor', 3, 'record, éléments ≥ 24 px'],
  ['ok', 'floor', 3, 'objectif atteint (marques, grands chiffres)'],
  ['on-action', 'action', 7, 'libellé du CTA'],
  ['on-current', 'current', 7, 'élément en cours'],
  ['mute', 'floor', 1.5, 'filets et icônes inactives (pas de texte)'],
];

let fail = 0;
for (const [name, vars] of [['sombre', dark], ['clair', light]]) {
  console.log(`\n— Thème ${name}`);
  for (const [fg, bg, min, role] of PAIRS) {
    const r = ratio(resolve(vars, vars[fg]), resolve(vars, vars[bg]));
    const ok = r >= min;
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${r.toFixed(2).padStart(5)}:1  (min ${min})  --${fg} sur --${bg} · ${role}`);
  }
}
console.log(fail ? `\n${fail} échec(s)` : '\nTout est conforme');
process.exit(fail ? 1 : 0);
