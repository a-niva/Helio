// Tests de l'implémentation de référence. Usage : node --test helio-ux-v3/ml/reference/
// À porter en Vitest dans tests/unit/coach/ (lot L5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pct, repsAtFailure, StrengthFilter, IntraSessionDecay, RirBias, MuscleFatigue, Acceptance, decideLoaded, decideBodyweight, transferPrior, fitK, DurationModel, P_STAR, FEATURES, MODEL_VERSION } from './coach-model.mjs';

const LOADS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
const base = { loads: LOADS, lo: 8, hi: 12, rirTarget: 2, sets: 3, rest: 120, pStar: P_STAR.standard };
const sess = (load, reps, rir, target = reps) => [0, 1, 2].map((j) => ({ load, reps, rir, target, setIndex: j, rest: 120, channel: 'tap' }));

test('version et composantes actives', () => {
  assert.match(MODEL_VERSION, /^coach-model\/3\./);
  assert.deepEqual(FEATURES, { censoredUpdates: true, rirBias: true, intraSessionDecay: true, fitK: false });
});

test('courbe reps ↔ % de 1RM : cohérente et inversible', () => {
  assert.equal(pct(1, 30), 1);
  for (const n of [3, 8, 12, 20]) {
    const w = 20, s = Math.log(w / pct(n, 30));
    assert.ok(Math.abs(repsAtFailure(s, w, 30) - n) < 1e-9);
  }
});

test('le filtre converge vers la vraie force avec des réserves déclarées exactes', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(20) });       // départ : 20 kg, vraie force 28 kg
  for (let t = 0; t < 12; t++) { const n = repsAtFailure(Math.log(28), 20, 30); f.updateSession(sess(20, Math.floor(n) - 2, n - (Math.floor(n) - 2)), { rirTarget: 2 }, t / 3); }
  assert.ok(Math.abs(f.estimate().value - 28) < 1.5, `estimé ${f.estimate().value}`);
  assert.ok(f.confidence() >= 4);
});

test('borne censurée : remonte une estimation trop basse, ne la fait jamais baisser', () => {
  const low = new StrengthFilter({ mode: 'loaded', s0: Math.log(15) });
  const before = low.m[0]; low.updateSession(sess(14, 12, null, 12), { rirTarget: 2 }, 0);     // 14 kg × 12 réussi, réserve inconnue
  assert.ok(low.m[0] > before);
  const high = new StrengthFilter({ mode: 'loaded', s0: Math.log(40) });
  const b2 = high.m[0]; high.updateSession(sess(14, 8, null, 8), { rirTarget: 2 }, 0);
  assert.ok(high.m[0] >= b2 - 1e-12);
});

test('« 4+ » est une borne basse : jamais lu comme une réserve exacte de 4', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) });
  const b = f.m[0]; f.updateSession(sess(16, 8, 4, 8), { rirTarget: 2 }, 0);           // 16 kg × 8 « 4+ » : borne n ≥ 12, sous l'estimation
  assert.ok(f.m[0] >= b - 1e-12);
});

test('décision : charges réalisables, un pas au plus, jamais de hausse après un échec', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(40) });
  const d1 = decideLoaded(f, { ...base, lastLoad: 14, lastFailed: false });
  assert.ok(LOADS.includes(d1.load)); assert.ok(d1.load <= 16);
  const d2 = decideLoaded(f, { ...base, lastLoad: 14, lastFailed: true });
  assert.ok(d2.load <= 14);
  assert.equal(d1.repsBySet.length, 3); assert.ok(d1.repsBySet.every((r) => r >= 8 && r <= 12));
});

test('décision : à la charge maximale, signal d\'échelle (tempo, pause, variante) au lieu d\'une hausse', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(45) }); f.P[0][0] = 0.0004;
  const d = decideLoaded(f, { ...base, lastLoad: 24, lastFailed: false });
  assert.equal(d.load, 24); assert.equal(d.ladder, true);
});

test('cibles par série décroissantes avec la fatigue intra-séance', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) }), dec = new IntraSessionDecay();
  const d = decideLoaded(f, { ...base, lastLoad: null, lastFailed: false, decay: dec });
  for (let j = 1; j < 3; j++) assert.ok(d.repsBySet[j] <= d.repsBySet[j - 1]);
  assert.ok(dec.usefulRest() >= 30 && dec.usefulRest() <= 240);
});

test('déterminisme : mêmes entrées, mêmes sorties', () => {
  const run = () => { const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(22) }); const out = []; for (let t = 0; t < 8; t++) { f.updateSession(sess(16, 10, t % 2 ? 2 : null, 10), { rirTarget: 2, bias: 0.3 }, t / 3); out.push(decideLoaded(f, { ...base, lastLoad: 16, lastFailed: false })); } return JSON.stringify(out); };
  assert.equal(run(), run());
});

test('poids du corps : quantile prudent, échelle quand le haut est sûr', () => {
  const f = new StrengthFilter({ mode: 'bodyweight', s0: Math.log(30) }); f.P[0][0] = 0.0004;
  const d = decideBodyweight(f, { lo: 10, hi: 15, rirTarget: 2, sets: 3, pStar: P_STAR.standard });
  assert.equal(d.reps, 15); assert.equal(d.ladder, true);
});

test('transfert vers une variante plus difficile : moyenne abaissée, incertitude élargie', () => {
  const f = new StrengthFilter({ mode: 'bodyweight', s0: Math.log(20) }); f.P[0][0] = 0.001;
  const g = transferPrior(f, 1.3);
  assert.ok(Math.abs(Math.exp(g.m[0]) - 20 / 1.3) < 1e-9); assert.ok(g.P[0][0] > f.P[0][0]);
});

test('chute de performance : deux innovations ≤ −2 de suite', () => {
  const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) }); f.P[0][0] = 0.0004;
  for (let t = 0; t < 2; t++) f.updateSession(sess(20, 3, 0, 10), { rirTarget: 2 }, t);
  assert.equal(f.drop(), true);
});

test('biais de réserve : apprend un écart systématique', () => {
  const b = new RirBias(); for (let i = 0; i < 30; i++) b.observe(3, 1.5, 4);
  assert.ok(b.value > 1 && b.value < 1.6);
});

test('fatigue musculaire : niveau, heure de retour à « prêt »', () => {
  const m = new MuscleFatigue(); m.add(0, 'dos', 8);
  const l = m.level(24, 'dos');
  assert.ok(l.level >= 1); assert.ok(l.readyAtHours > 24);
  assert.equal(m.level(400, 'dos').level, 0);
});

test('tolérance : 3 refus divisent le pas par deux (règle de spec 03)', () => {
  const a = new Acceptance(); for (let i = 0; i < 3; i++) a.observe(false);
  assert.equal(a.stepFactor, 0.5);
});

test('ajustement de k : a priori conservé sans reps variées', () => {
  const hist = [0, 1, 2].map((t) => ({ sets: sess(16, 10, 2, 10), ctx: { rirTarget: 2 }, tWeeks: t }));
  assert.equal(fitK(hist, (k) => new StrengthFilter({ mode: 'loaded', s0: Math.log(25), k })), 30);
});

test('durée de séance estimée', () => {
  const d = new DurationModel(); d.observe('rowing', 40, 100);
  const sec = d.estimate([{ ex: 'rowing', sets: 3, defaultRest: 120 }]);
  assert.equal(sec, 3 * 40 + 2 * 100 + 60);
});
