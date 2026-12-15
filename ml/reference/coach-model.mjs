// Helio — modèle du coach v3 : implémentation de référence (ml/MODELE.md).
// JavaScript pur, sans dépendance, déterministe (aucun Math.random, ordre de calcul fixe).
// Destination : src/lib/coach/ (lot L5, partie « estimateurs »), à porter en TypeScript derrière l'API du Worker.
// Chaque fonction renvoie aussi les termes qui servent aux gabarits d'explication.

export const MODEL_VERSION = 'coach-model/3.0.0';

/* ---------- Constantes (a priori tirés de la littérature, voir MODELE.md §4) ---------- */
export const PRIOR = {
  k: 30,                // endurance : pct(n) = 1 / (1 + (n-1)/k) ; k = 30 ≈ Epley
  kGrid: [18, 21, 24, 27, 30, 33, 36, 40, 45],
  sdS0: 0.25,           // incertitude initiale sur log-force (≈ 25 %)
  sdV0: 0.01,           // incertitude initiale sur la pente (log/semaine)
  qS: 0.0002,           // bruit de processus sur le niveau (par semaine)
  qV: 0.00001,          // bruit de processus sur la pente (par semaine)
  qGap: 0.002,          // incertitude ajoutée par semaine d'absence au-delà de 2 semaines
  detrain: 0.01,        // perte de force par semaine d'absence au-delà de 2 semaines
  sdDay: 0.03,          // variabilité d'un jour à l'autre (irréductible)
  sdCount: 0.5,         // erreur de comptage (reps)
  sdRirReported: 0.7,   // erreur d'une réserve déclarée (après correction du biais)
  sdRirUnknown: 1.2,    // réserve non déclarée : incertitude autour de la cible
  misPerRep: 0.004,     // erreur de forme de la courbe, croissante avec les reps
  announcedFactor: 2,   // total annoncé à la voix : variance doublée (pèse moitié moins)
  decay: { delta: 0.06, beta: 0.04, sdDelta: 0.04, sdBeta: 0.03, sdObs: 0.08 }, // fatigue intra-séance
  bias: { mean: 0, sd: 1.0, sdObs: 1.2 },  // biais de réserve (déclarée − réelle)
  gamma: { mean: 0.004, sd: 0.004, sdObs: 0.05 }, // effet de la fatigue musculaire sur la performance
};
// Réglage « Progression » (spec 07) = probabilité exigée d'atteindre le bas de la fourchette à la réserve cible.
// Valeurs choisies sur le banc d'essai (MODELE.md §7) : Standard 0,70.
export const P_STAR = { prudente: 0.80, standard: 0.70, ambitieuse: 0.60 };
// Composantes actives en v1. fitK est désactivé : sur le banc d'essai, il dégrade les décisions (k peu identifiable).
export const FEATURES = { censoredUpdates: true, rirBias: true, intraSessionDecay: true, fitK: false };

/* ---------- Outils numériques ---------- */
const erf = (x) => { // Abramowitz-Stegun 7.1.26, |erreur| < 1,5e-7
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
};
export const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
export const zOf = (p) => { // quantile normal (Acklam, simplifié par bissection pour rester exact et déterministe)
  let lo = -8, hi = 8; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (Phi(m) < p) lo = m; else hi = m; } return (lo + hi) / 2;
};

/* ---------- Courbe reps ↔ % de la force maximale ---------- */
export const pct = (n, k) => 1 / (1 + (n - 1) / k);                  // fraction de 1RM tenable pour n reps à l'échec
export const repsAtFailure = (s, w, k) => 1 + k * (Math.exp(s - Math.log(w)) - 1); // n̂ pour une charge w

/* ---------- Filtre de Kalman, tendance locale (niveau + pente) en log ---------- */
export class StrengthFilter {
  constructor({ mode = 'loaded', s0, k = PRIOR.k } = {}) {
    this.mode = mode;           // 'loaded' : s = log 1RM (kg) ; 'bodyweight' : s = log reps à l'échec ; 'hold' : s = log durée max
    this.k = k;
    this.m = [s0, 0];
    this.P = [[PRIOR.sdS0 ** 2, 0], [0, PRIOR.sdV0 ** 2]];
    this.t = null;              // date (semaines) de la dernière mise à jour
    this.sessions = 0;
    this.lastZ = [];            // innovations standardisées des dernières séances
  }
  clone() { const c = new StrengthFilter({ mode: this.mode, s0: this.m[0], k: this.k }); c.m = [...this.m]; c.P = this.P.map((r) => [...r]); c.t = this.t; c.sessions = this.sessions; c.lastZ = [...this.lastZ]; return c; }

  /** Avance l'état jusqu'à la date tWeeks. */
  predict(tWeeks) {
    if (this.t === null) { this.t = tWeeks; return; }
    const d = Math.max(0, tWeeks - this.t), gap = Math.max(0, d - 2);
    const [s, v] = this.m, P = this.P;
    this.m = [s + v * d - PRIOR.detrain * gap, v];
    const p00 = P[0][0] + 2 * d * P[0][1] + d * d * P[1][1] + PRIOR.qS * d + PRIOR.qGap * gap;
    const p01 = P[0][1] + d * P[1][1];
    this.P = [[p00, p01], [p01, P[1][1] + PRIOR.qV * d]];
    this.t = tWeeks;
  }

  /** Observation de log-force tirée d'une série (n = reps à l'échec estimées), et sa variance. */
  observation(set, ctx) {
    const { reps, load, rir, channel, setIndex = 0 } = set;
    const bias = ctx.bias ?? 0, decay = ctx.decayFactor ? ctx.decayFactor(setIndex) : 1;
    const known = rir !== null && rir !== undefined;
    const rirTrue = known ? rir - bias : ctx.failed ? 0.5 : ctx.rirTarget;
    const n = Math.max(1, (reps + rirTrue) / decay);          // ramené à la première série
    const sdN2 = PRIOR.sdCount ** 2 + (known ? PRIOR.sdRirReported : PRIOR.sdRirUnknown) ** 2;
    let z, varZ;
    if (this.mode === 'loaded') {
      z = Math.log(load) + Math.log(1 + (n - 1) / this.k);
      varZ = sdN2 / (this.k + n - 1) ** 2 + (PRIOR.misPerRep * (n - 1)) ** 2;
    } else {
      z = Math.log(n);
      varZ = sdN2 / (n * n) + (PRIOR.misPerRep * 2) ** 2;
    }
    if (channel === 'voice-announced') varZ *= PRIOR.announcedFactor;
    return { z, varZ, n };
  }

  /**
   * Met à jour l'état avec les séries d'une séance.
   * - Série informative (réserve déclarée, ou échec avant la cible) : mesure ponctuelle ; moyenne pondérée + bruit du jour.
   * - Série « cible atteinte, réserve inconnue » : seulement une borne basse (reps à l'échec ≥ reps + 0,5).
   *   Mise à jour censurée (ADF : moments d'une normale tronquée) ; la traiter comme une mesure exacte
   *   ferait sous-estimer la force et entretiendrait des prescriptions trop faciles (voir MODELE.md §5.3).
   */
  updateSession(sets, ctx, tWeeks) {
    this.predict(tWeeks);
    const shift = ctx.fatigueShift ?? 0;                       // perte attendue liée à la fatigue musculaire
    const RIR_MAX = 4; // pastille « 4+ » : réserve d'au moins 4, donc borne basse
    const isCensored = (st) => (st.rir != null && st.rir >= RIR_MAX) || ((st.rir === null || st.rir === undefined) && st.target != null && st.reps >= st.target);
    const point = sets.filter((st) => !isCensored(st)), cens = sets.filter(isCensored);
    let logLik = 0, innov = null;
    if (point.length) {
      const obs = point.map((st) => this.observation(st, { ...ctx, failed: st.target != null && st.reps < st.target }));
      const wsum = obs.reduce((a, o) => a + 1 / o.varZ, 0);
      const z = obs.reduce((a, o) => a + o.z / o.varZ, 0) / wsum;
      const r = this.#pointUpdate(z, 1 / wsum + PRIOR.sdDay ** 2, shift);
      logLik += r.logLik; innov = r.innovation;
    }
    if (cens.length) { // borne la plus informative de la séance
      const lows = cens.map((st) => this.observation({ ...st, rir: st.rir != null && st.rir >= RIR_MAX ? RIR_MAX : 0.5 + (ctx.bias ?? 0) }, ctx));
      const best = lows.reduce((a, o) => (o.z > a.z ? o : a));
      const r = this.#censoredUpdate(best.z, best.varZ + PRIOR.sdDay ** 2, shift);
      logLik += r.logLik; if (innov === null) innov = r.innovation;
    }
    this.sessions++;
    if (innov !== null) this.lastZ = [...this.lastZ.slice(-4), innov];
    return { innovation: innov, logLik };
  }
  #pointUpdate(z, R, shift) {
    const S = this.P[0][0] + R, y = z - (this.m[0] - shift);
    const K0 = this.P[0][0] / S, K1 = this.P[1][0] / S, P = this.P;
    this.m = [this.m[0] + K0 * y, this.m[1] + K1 * y];
    const p00 = P[0][0] - K0 * P[0][0], p01 = P[0][1] - K0 * P[0][1], p11 = P[1][1] - K1 * P[0][1];
    this.P = [[p00, p01], [p01, p11]];
    return { innovation: y / Math.sqrt(S), logLik: -0.5 * (Math.log(2 * Math.PI * S) + y * y / S) };
  }
  #censoredUpdate(zLow, R, shift) { // s + bruit ≥ zLow
    const S = this.P[0][0] + R, sq = Math.sqrt(S), alpha = (this.m[0] - shift - zLow) / sq;
    const cdf = Math.max(1e-12, Phi(alpha)), lam = Math.exp(-0.5 * alpha * alpha) / Math.sqrt(2 * Math.PI) / cdf;
    const P = this.P, g0 = P[0][0] / sq, g1 = P[1][0] / sq, shrink = lam * (lam + alpha);
    this.m = [this.m[0] + g0 * lam, this.m[1] + g1 * lam];
    const p00 = P[0][0] - g0 * g0 * shrink, p01 = P[0][1] - g0 * g1 * shrink, p11 = P[1][1] - g1 * g1 * shrink;
    this.P = [[p00, p01], [p01, p11]];
    return { innovation: alpha > 0 ? 0 : alpha, logLik: Math.log(cdf) };
  }

  sdLevel() { return Math.sqrt(this.P[0][0] + PRIOR.sdDay ** 2); }
  /** Reps à l'échec prédites (médiane) pour une charge et un rang de série. */
  predictFailureReps(load, decay = 1) {
    return this.mode === 'loaded' ? repsAtFailure(this.m[0], load, this.k) * decay : Math.exp(this.m[0]) * decay;
  }
  /** P(reps à l'échec ≥ nNeeded) pour une charge donnée. */
  probAtLeast(nNeeded, load, decay = 1) {
    const target = nNeeded / decay;
    const sNeed = this.mode === 'loaded' ? Math.log(load) + Math.log(1 + (target - 1) / this.k) : Math.log(target);
    return 1 - Phi((sNeed - this.m[0]) / this.sdLevel());
  }
  /** Confiance en 5 niveaux (spec 03) à partir de l'incertitude relative. */
  confidence() {
    const sd = Math.sqrt(this.P[0][0]);
    return sd > 0.10 ? 1 : sd > 0.07 ? 2 : sd > 0.05 ? 3 : sd > 0.03 ? 4 : 5;
  }
  /** Force estimée lisible (kg pour un exercice chargé, reps sinon) avec intervalle à 80 %. */
  estimate() {
    const sd = Math.sqrt(this.P[0][0]), z = 1.2816;
    return { value: Math.exp(this.m[0]), low: Math.exp(this.m[0] - z * sd), high: Math.exp(this.m[0] + z * sd), weeklyChange: Math.exp(this.m[1]) - 1 };
  }
  /** Plateau : pente probablement nulle sur au moins 3 séances. */
  plateau() { return this.sessions >= 3 && Phi((0.002 - this.m[1]) / Math.sqrt(this.P[1][1])) >= 0.8; }
  /** Chute de performance : deux innovations standardisées ≤ −2 de suite. */
  drop() { const z = this.lastZ; return z.length >= 2 && z.at(-1) <= -2 && z.at(-2) <= -2; }
}

/* ---------- Régression bayésienne conjuguée à une ou deux variables (bruit connu) ---------- */
export class BayesLinear {
  constructor(mean, sd, sdObs) { this.mu = [...mean]; this.S = mean.map((_, i) => mean.map((_, j) => (i === j ? sd[i] ** 2 : 0))); this.sdObs = sdObs; this.n = 0; }
  update(x, y) { // x : vecteur de régresseurs, y : observation
    const d = this.mu.length, Sx = this.S.map((r) => r.reduce((a, v, j) => a + v * x[j], 0));
    const s = x.reduce((a, v, i) => a + v * Sx[i], 0) + this.sdObs ** 2;
    const e = y - x.reduce((a, v, i) => a + v * this.mu[i], 0);
    for (let i = 0; i < d; i++) this.mu[i] += Sx[i] * e / s;
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) this.S[i][j] -= Sx[i] * Sx[j] / s;
    this.n++;
  }
}

/** Fatigue intra-séance : log n_j − log n_{j−1} = −δ + β·log(repos/120 s). */
export class IntraSessionDecay {
  constructor() { const p = PRIOR.decay; this.reg = new BayesLinear([p.delta, p.beta], [p.sdDelta, p.sdBeta], p.sdObs); }
  observe(nPrev, nCur, restSec) { if (nPrev > 0 && nCur > 0) this.reg.update([-1, Math.log(restSec / 120)], Math.log(nCur / nPrev)); }
  /** Facteur multiplicatif sur les reps à l'échec pour la série j (0 = première). */
  factor(j, restSec = 120) { const [d, b] = this.reg.mu; return Math.exp(j * (-d + b * Math.log(restSec / 120))); }
  /** Repos utile : plus court repos (30–240 s) dont la perte par série reste ≤ dropMax. */
  usefulRest(dropMax = 0.05) { const [d, b] = this.reg.mu; if (b <= 0.005) return 180; return Math.round(Math.min(240, Math.max(30, 120 * Math.exp((d - dropMax) / b)))); }
}

/** Biais de réserve (déclarée − réelle), un scalaire par utilisateur. */
export class RirBias {
  constructor() { const p = PRIOR.bias; this.reg = new BayesLinear([p.mean], [p.sd], p.sdObs); }
  /** rirReported − rirImplied (réserve impliquée par le modèle avant mise à jour). N'apprend que si le modèle est assez sûr. */
  observe(rirReported, rirImplied, confidence) { if (confidence >= 3) this.reg.update([1], rirReported - rirImplied); }
  get value() { return this.reg.mu[0]; }
}

/** Fatigue musculaire entre séances (impulsion-réponse) et son effet appris sur la performance. */
export const TAU_HOURS = { pectoraux: 48, dos: 48, epaules: 48, bras: 36, cuisses: 72, fessiers: 72, mollets: 24, abdominaux: 24 };
export class MuscleFatigue {
  constructor() { this.events = []; const p = PRIOR.gamma; this.reg = new BayesLinear([p.mean], [p.sd], p.sdObs); }
  add(tHours, muscle, hardSets) { this.events.push({ tHours, muscle, hardSets }); }
  load(tHours, muscle) { return this.events.filter((e) => e.muscle === muscle && e.tHours < tHours).reduce((a, e) => a + e.hardSets * Math.exp(-(tHours - e.tHours) / TAU_HOURS[muscle]), 0); }
  /** Perte de performance attendue (log) : γ · charge résiduelle. */
  shift(tHours, muscle) { return Math.max(0, this.reg.mu[0]) * this.load(tHours, muscle); }
  /** Apprend γ à partir de l'innovation d'une séance (innovation brute en log). */
  learn(tHours, muscle, rawInnovation) { const f = this.load(tHours, muscle); if (f > 0.5) this.reg.update([-f], rawInnovation); }
  /** Niveau affiché (spec S02) : 0 prêt (< 1 %), 1 récupère (1–3 %), 2 fatigué (> 3 %) ; et heure où le muscle redevient prêt. */
  level(tHours, muscle) {
    const loss = this.shift(tHours, muscle); const lvl = loss < 0.01 ? 0 : loss <= 0.03 ? 1 : 2;
    let h = tHours; while (this.shift(h, muscle) >= 0.01 && h < tHours + 240) h += 1;
    return { level: lvl, expectedLoss: loss, readyAtHours: h };
  }
}

/** Tolérance à la progression : Beta sur « hausse acceptée ». */
export class Acceptance {
  constructor() { this.a = 2; this.b = 1; }
  observe(accepted) { if (accepted) this.a++; else this.b++; }
  get mean() { return this.a / (this.a + this.b); }
  /** Multiplicateur de pas : 1, puis 0,5 quand la moyenne passe sous 0,4 (≈ 3 refus, règle de spec 03). */
  get stepFactor() { return this.mean < 0.4 ? 0.5 : 1; }
}

/* ---------- Décision : charge et reps (couche de règles alimentée par le modèle) ---------- */
/**
 * @param f StrengthFilter (mode 'loaded')
 * @param o { loads (charges réalisables triées), lastLoad, lastFailed, lo, hi, rirTarget, sets, decay (IntraSessionDecay), rest, pStar }
 * @returns { load, reps, prob, reason, ladder }
 */
export function decideLoaded(f, o) {
  const last = o.sets - 1, dec = o.decay ? o.decay.factor(last, o.rest) : 1;
  const iLast = o.loads.indexOf(o.lastLoad);
  const maxIdx = o.lastLoad == null ? o.loads.length - 1 : o.lastFailed ? iLast : Math.min(o.loads.length - 1, iLast + 1); // garde-fous : un pas au plus, jamais de hausse après un échec
  let pick = null;
  for (let i = maxIdx; i >= 0; i--) {
    const w = o.loads[i], p = f.probAtLeast(o.lo + o.rirTarget, w, dec);
    if (p >= o.pStar) { pick = { i, w, p }; break; }
  }
  if (!pick) { const w = o.loads[0]; pick = { i: 0, w, p: f.probAtLeast(o.lo + o.rirTarget, w, dec) }; }
  // Cible de reps par série : la fatigue intra-séance fait baisser les reps tenables (ex. 12, 12, 11).
  const repsBySet = Array.from({ length: o.sets }, (_, j) => Math.max(o.lo, Math.min(o.hi, Math.floor(f.predictFailureReps(pick.w, o.decay ? o.decay.factor(j, o.rest) : 1) - o.rirTarget))));
  const reps = repsBySet[0];
  const atMax = pick.i === o.loads.length - 1;
  const ladder = atMax && f.probAtLeast(o.hi + o.rirTarget, pick.w, dec) >= o.pStar;
  const est = f.estimate();
  return { load: pick.w, reps, repsBySet, prob: pick.p, ladder, terms: { e1rm: est.value, e1rmLow: est.low, weeklyChange: est.weeklyChange, confidence: f.confidence() } };
}

/** Exercice au poids du corps : reps cibles au quantile prudent ; variante suivante si le haut de la fourchette est sûr. */
export function decideBodyweight(f, o) {
  const z = zOf(o.pStar), sd = f.sdLevel();
  const repsBySet = Array.from({ length: o.sets }, (_, j) => Math.max(o.lo, Math.min(o.hi, Math.floor(Math.exp(f.m[0] - z * sd) * (o.decay ? o.decay.factor(j, o.rest) : 1) - o.rirTarget))));
  const reps = repsBySet[0];
  const ladder = f.probAtLeast(o.hi + o.rirTarget, 1, o.decay ? o.decay.factor(o.sets - 1, o.rest) : 1) >= o.pStar;
  return { reps, repsBySet, ladder, terms: { capacity: Math.exp(f.m[0]), confidence: f.confidence() } };
}

/** Démarrage d'une variante ou d'un remplacement : a priori transféré, incertitude élargie (remplace « 10 % de prudence »). */
export function transferPrior(from, difficultyRatio, extraSd = 0.15) {
  const f = from.clone(); f.m = [from.m[0] - Math.log(difficultyRatio), 0]; f.P = [[from.P[0][0] + extraSd ** 2, 0], [0, PRIOR.sdV0 ** 2]]; f.sessions = 0; f.lastZ = []; return f;
}

/**
 * Ajustement empirique de k (endurance) : grille déterministe, maximum de la vraisemblance prédictive + a priori.
 * k n'est identifiable que si l'historique couvre des reps variées : sans écart d'au moins minSpread reps, on garde l'a priori
 * (sinon l'ajustement n'ajoute que du bruit, voir MODELE.md §7).
 */
export function fitK(history, makeFilter, minSpread = 6) {
  const ns = history.flatMap((h) => h.sets.map((st) => st.reps + (st.rir ?? 0)));
  if (ns.length === 0 || Math.max(...ns) - Math.min(...ns) < minSpread) return PRIOR.k;
  let best = null;
  for (const k of PRIOR.kGrid) {
    const f = makeFilter(k); let ll = -0.5 * ((Math.log(k) - Math.log(PRIOR.k)) / 0.25) ** 2;
    for (const h of history) ll += f.updateSession(h.sets, h.ctx, h.tWeeks).logLik;
    if (!best || ll > best.ll) best = { k, ll };
  }
  return best.k;
}

/** Durée d'une séance (S03) : moyennes lissées par exercice de la durée d'une série et du repos réel. */
export class DurationModel {
  constructor() { this.set = new Map(); this.rest = new Map(); this.transition = 60; }
  static ewma(prev, x, a = 0.3) { return prev == null ? x : prev + a * (x - prev); }
  observe(ex, setSec, restSec) { this.set.set(ex, DurationModel.ewma(this.set.get(ex), setSec)); if (restSec != null) this.rest.set(ex, DurationModel.ewma(this.rest.get(ex), restSec)); }
  estimate(plan) { return plan.reduce((a, p) => a + p.sets * (this.set.get(p.ex) ?? 40) + (p.sets - 1) * (this.rest.get(p.ex) ?? p.defaultRest) + this.transition, 0); }
}
