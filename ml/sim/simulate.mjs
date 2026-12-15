// Banc d'essai du modèle du coach (ml/MODELE.md §7). Déterministe (graine fixe), sans dépendance.
// Usage : node helio-ux-v3/ml/sim/simulate.mjs [nombreUtilisateurs=300]
// Compare, sur les mêmes utilisateurs synthétiques :
//   A. Double progression classique (référence « appli de carnet »)
//   B. Filtre de Kalman seul (k = 30, sans biais de réserve, sans fatigue intra-séance)
//   C. Modèle v3 retenu (Kalman + mises à jour censurées + biais de réserve + fatigue intra-séance avec cibles par série, seuil Standard 0,70)
// ABLATION=1 ajoute les variantes de l'ablation ; EXTRA='[{"label":…,"k":…,"bias":…,"decay":…,"pStar":…}]' des variantes libres.
import { StrengthFilter, IntraSessionDecay, RirBias, decideLoaded, decideBodyweight, transferPrior, fitK, repsAtFailure, P_STAR } from '../reference/coach-model.mjs';

const N = +(process.argv[2] || 300), WEEKS = 26, PER_WEEK = 3;
const LOADS = Array.from({ length: 12 }, (_, i) => 2 * (i + 1));          // haltères 2 à 24 kg, pas de 2
const LO = 8, HI = 12, RIR = 2, SETS = 3, REST = 120;

/* ---------- Hasard déterministe ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const U = (r, a, b) => a + (b - a) * r();

/* ---------- Utilisateur synthétique ---------- */
function makeUser(seed) {
  const r = rng(seed);
  return {
    r, s: Math.log(U(r, 16, 34)), k: U(r, 20, 40), bias: U(r, -1, 1.5), report: 0.5,
    delta: U(r, 0.03, 0.12), beta: U(r, 0.02, 0.06), g: U(r, 0.002, 0.006),
    guess: U(r, 0.75, 1.25),                                     // erreur de l'estimation initiale (démarrage à froid)
    cap0: U(r, 12, 30),                                          // pompes : reps à l'échec au départ
  };
}
const sessionDates = () => { const out = []; for (let w = 0; w < WEEKS; w++) { if (w >= 19 && w < 22) continue; for (let d = 0; d < PER_WEEK; d++) out.push(w + d / PER_WEEK); } return out; };

/** Réalise une séance : l'utilisateur vise les reps prescrites ; s'il ne peut pas, il va jusqu'à l'échec. */
function perform(u, sDay, load, targets, mode) {
  const sets = [];
  for (let j = 0; j < SETS; j++) {
    const target = Array.isArray(targets) ? targets[j] : targets;
    const rest = j === 0 ? REST : U(u.r, 90, 150);
    const fac = Math.exp(j * (-u.delta + u.beta * Math.log(rest / 120)));
    const nMax = (mode === 'loaded' ? repsAtFailure(sDay, load, u.k) : Math.exp(sDay)) * fac;
    const reps = Math.floor(nMax) >= target ? target : Math.max(0, Math.floor(nMax));
    const trueRir = nMax - reps;
    const rir = u.r() < u.report ? Math.max(0, Math.min(4, Math.round(trueRir + u.bias + 0.7 * gauss(u.r))))  /* pastilles 0 · 1 · 2 · 3 · 4+ */ : null;
    sets.push({ reps, load, rir, trueRir, nMax, rest, setIndex: j, channel: 'voice-counted', target });
  }
  return sets;
}
function adapt(u, sets, week, key) { // gain de force selon la proximité de l'échec
  const stim = sets.reduce((a, s) => a + (s.trueRir <= 3 ? 1 : s.trueRir <= 4 ? 0.5 : 0.15), 0) / sets.length;
  const plateau = week >= 12 && week < 16 ? 0 : 1;
  u[key] += u.g * stim * Math.exp(-week / 30) * plateau;
}

/* ---------- Coachs ---------- */
const nearest = (x) => LOADS.reduce((b, w) => (Math.abs(w - x) < Math.abs(b - x) ? w : b), LOADS[0]);
function coachBaseline() {
  let load = null, failed = false;
  return {
    name: 'A · double progression',
    decide(u, guessE1rm) { if (load === null) load = nearest(guessE1rm / (1 + (HI + RIR - 1) / 30)); return { load, reps: HI }; },
    predictN(guessE1rm) { return this.lastN ?? 1 + 30 * (guessE1rm / load - 1); },
    learn(sets) {
      const s0 = sets[0]; this.lastN = s0.reps + (s0.rir ?? 0);
      const i = LOADS.indexOf(load);
      if (sets.some((s) => s.reps < LO)) { load = LOADS[Math.max(0, i - 1)]; failed = true; }
      else if (sets.every((s) => s.reps >= HI) && !failed) load = LOADS[Math.min(LOADS.length - 1, i + 1)];
      else failed = false;
    },
  };
}
function coachModel(full, opt = full ? { k: false, bias: true, decay: true } : { k: false, bias: false, decay: false }, label) {
  let f = null, f0 = null, last = null, lastFailed = false; const decay = new IntraSessionDecay(), bias = new RirBias(), hist = [];
  return {
    name: label || (full ? 'C · modèle v3 retenu' : 'B · Kalman seul'),
    decide(u, guessE1rm, t) {
      if (!f) { f0 = Math.log(guessE1rm); f = new StrengthFilter({ mode: 'loaded', s0: f0 }); }
      f.predict(t);
      const d = decideLoaded(f, { loads: LOADS, lastLoad: last, lastFailed, lo: LO, hi: HI, rirTarget: RIR, sets: SETS, decay: opt.decay ? decay : null, rest: REST, pStar: opt.pStar ?? P_STAR.standard });
      return { load: d.load, reps: d.repsBySet };
    },
    predictN(_, load) { return f.predictFailureReps(load); },
    learn(sets, t) {
      const ctx = { rirTarget: RIR, bias: opt.bias ? bias.value : 0, decayFactor: opt.decay ? (j) => decay.factor(j, REST) : null };
      if (opt.bias) for (const s of sets) if (s.rir !== null && s.rir < 4) bias.observe(s.rir, f.predictFailureReps(s.load, decay.factor(s.setIndex, s.rest)) - s.reps, f.confidence());
      f.updateSession(sets, ctx, t);
      if (full) {
        for (let j = 1; j < sets.length; j++) { const a = sets[j - 1], b = sets[j]; const na = a.rir !== null && a.rir < 4 ? a.reps + a.rir - bias.value : a.reps < a.target ? a.reps + 0.5 : null; const nb = b.rir !== null && b.rir < 4 ? b.reps + b.rir - bias.value : null; if (na && nb) decay.observe(na, nb, b.rest); }
        hist.push({ sets, ctx: { ...ctx }, tWeeks: t });
        if (opt.k && hist.length >= 6 && hist.length % 6 === 0) { // ajustement de k, puis rejeu
          const k = fitK(hist, (kk) => new StrengthFilter({ mode: 'loaded', s0: f0, k: kk }));
          const g = new StrengthFilter({ mode: 'loaded', s0: f0, k }); for (const h of hist) g.updateSession(h.sets, h.ctx, h.tWeeks); f = g;
        }
      }
      last = sets[0].load; lastFailed = sets.some((s) => s.reps < LO);
    },
  };
}

/* ---------- Simulation ---------- */
function runLoaded(makeCoach) {
  const m = { notMax: 0, easyNotMax: 0, sets: 0, inTarget: 0, fail: 0, easy: 0, mae: 0, maeN: 0, gain: 0, changes: 0, early: { sets: 0, inTarget: 0 }, late: { sets: 0, inTarget: 0 } };
  for (let id = 0; id < N; id++) {
    const u = makeUser(1000 + id), c = makeCoach(), s0 = u.s; let prevLoad = null, prevT = null;
    const guess = Math.exp(u.s) * u.guess;
    sessionDates().forEach((t, idx) => {
      const week = Math.floor(t);
      if (prevT !== null && t - prevT > 1) u.s -= 0.01 * (t - prevT - 1); prevT = t; // désentraînement pendant la pause
      const sDay = u.s + 0.03 * gauss(u.r);
      const d = c.decide(u, guess, t);
      if (prevLoad !== null && d.load !== prevLoad) m.changes++; prevLoad = d.load;
      const pred = c.predictN(guess, d.load);
      const sets = perform(u, sDay, d.load, d.reps, 'loaded');
      m.mae += Math.abs(pred - sets[0].nMax); m.maeN++;
      for (const s of sets) {
        const ok = s.reps >= LO && s.reps <= HI && Math.abs(s.trueRir - RIR) <= 1;
        m.sets++; if (ok) m.inTarget++; if (s.reps < LO) m.fail++; if (s.trueRir >= RIR + 2) m.easy++;
        if (s.load < LOADS.at(-1)) { m.notMax++; if (s.trueRir >= RIR + 2) m.easyNotMax++; }
        const bucket = idx < 9 ? m.early : idx >= 60 ? m.late : null; if (bucket) { bucket.sets++; if (ok) bucket.inTarget++; }
      }
      c.learn(sets, t); adapt(u, sets, week, 's');
    });
    m.gain += Math.exp(u.s - s0) - 1;
  }
  const pc = (a, b) => (100 * a / b).toFixed(1) + ' %';
  return { coach: makeCoach().name, 'séries dans la cible': pc(m.inTarget, m.sets), 'dont 3 premières semaines': pc(m.early.inTarget, m.early.sets), 'dont fin de cycle': pc(m.late.inTarget, m.late.sets), 'échecs (< bas de fourchette)': pc(m.fail, m.sets), 'trop faciles (réserve ≥ 4)': pc(m.easy, m.sets), 'trop faciles hors charge max': pc(m.easyNotMax, m.notMax), 'erreur de prédiction (reps à l\'échec)': (m.mae / m.maeN).toFixed(2), 'gain de force sur 26 sem.': pc(m.gain, N), 'changements de charge / séance': (m.changes / (m.maeN / N) / N).toFixed(2) };
}

function runBodyweight(useModel) {
  const m = { sets: 0, inTarget: 0, fail: 0, easy: 0 };
  for (let id = 0; id < N; id++) {
    const u = makeUser(5000 + id); u.cap = Math.log(u.cap0);
    let prevT = null;
    let f = useModel ? new StrengthFilter({ mode: 'bodyweight', s0: Math.log(u.cap0 * u.guess) }) : null, target = Math.round(u.cap0 * u.guess * 0.7), hitHi = 0;
    for (const t of sessionDates()) {
      if (prevT !== null && t - prevT > 1) u.cap -= 0.01 * (t - prevT - 1); prevT = t;
      const week = Math.floor(t), sDay = u.cap + 0.03 * gauss(u.r);
      let reps;
      if (useModel) { f.predict(t); const d = decideBodyweight(f, { lo: 10, hi: 15, rirTarget: RIR, sets: SETS, pStar: P_STAR.standard }); reps = d.repsBySet; if (d.ladder && f.sessions >= 2) { hitHi++; } else hitHi = 0; if (hitHi >= 2) { u.cap -= Math.log(1.3); f = transferPrior(f, 1.3); hitHi = 0; f.predict(t); reps = decideBodyweight(f, { lo: 10, hi: 15, rirTarget: RIR, sets: SETS, pStar: P_STAR.standard }).repsBySet; } }
      else reps = Math.max(10, Math.min(15, target));
      const sets = perform(u, sDay, 1, reps, 'bodyweight');
      for (const s of sets) { m.sets++; if (s.reps >= 10 && s.reps <= 15 && Math.abs(s.trueRir - RIR) <= 1) m.inTarget++; if (s.reps < 10) m.fail++; if (s.trueRir >= RIR + 2) m.easy++; }
      if (useModel) f.updateSession(sets, { rirTarget: RIR, bias: 0 }, t);
      else { if (sets.every((s) => s.reps >= 15)) { hitHi++; } else hitHi = 0; if (hitHi >= 2) { u.cap -= Math.log(1.3); target = 10; hitHi = 0; } else if (sets.every((s) => s.reps >= target)) target++; else if (sets.some((s) => s.reps < 10)) target = Math.max(10, target - 1); }
      adapt(u, sets, week, 'cap');
    }
  }
  const pc = (a, b) => (100 * a / b).toFixed(1) + ' %';
  return { coach: useModel ? 'C · modèle v3 retenu' : 'A · double progression', 'séries dans la cible': pc(m.inTarget, m.sets), 'échecs': pc(m.fail, m.sets), 'trop faciles': pc(m.easy, m.sets) };
}

const t0 = Date.now();
const EXTRA = process.env.EXTRA ? JSON.parse(process.env.EXTRA).map((o) => () => coachModel(true, o, o.label)) : [];
const ABL = process.env.ABLATION ? [() => coachModel(true, { k: false, bias: true, decay: false }, 'B + biais'), () => coachModel(true, { k: false, bias: false, decay: true }, 'B + fatigue intra'), () => coachModel(true, { k: true, bias: true, decay: true }, 'C + ajustement de k (écarté)'), () => coachModel(true, { k: false, bias: true, decay: true, pStar: 0.80 }, 'C, Prudente (0,80)'), () => coachModel(true, { k: false, bias: true, decay: true, pStar: 0.60 }, 'C, Ambitieuse (0,60)')] : [];
const loaded = [...ABL.length ? [] : [], coachBaseline, () => { const c = coachModel(false); return c; }, () => coachModel(true), ...ABL, ...EXTRA].map((mk) => runLoaded(mk));
const bw = [runBodyweight(false), runBodyweight(true)];
const table = (rows) => { const keys = Object.keys(rows[0]); console.log('| ' + keys.join(' | ') + ' |'); console.log('|' + keys.map(() => '---').join('|') + '|'); rows.forEach((r) => console.log('| ' + keys.map((k) => r[k]).join(' | ') + ' |')); };
console.log(`\n### Exercice chargé (rowing un bras, haltères 2–24 kg, fourchette ${LO}–${HI}, réserve ${RIR}, ${N} utilisateurs, ${WEEKS} semaines dont plateau sem. 12–16 et pause sem. 19–21)\n`);
table(loaded);
console.log(`\n### Poids du corps (pompes, fourchette 10–15, réserve ${RIR}, variante plus difficile ×1,3 quand le haut est tenu 2 séances)\n`);
table(bw);
console.log(`\nDurée : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
