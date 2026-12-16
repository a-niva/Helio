// Port of ml/reference/coach-model.test.mjs (17 tests) to Vitest, against the TypeScript model.
import { describe, expect, it } from 'vitest';
import {
	Acceptance,
	DurationModel,
	FEATURES,
	IntraSessionDecay,
	MODEL_VERSION,
	MuscleFatigue,
	P_STAR,
	RirBias,
	StrengthFilter,
	fitK,
	pct,
	repsAtFailure,
	transferPrior,
	type ModelSet
} from '../../../src/lib/coach/estimators/model';
import { decideBodyweight, decideLoaded } from '../../../src/lib/coach/decisions/probability';

const LOADS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
const base = {
	loads: LOADS,
	lo: 8,
	hi: 12,
	rirTarget: 2,
	sets: 3,
	rest: 120,
	pStar: P_STAR.standard
};
const sess = (load: number, reps: number, rir: number | null, target = reps): ModelSet[] =>
	[0, 1, 2].map((j) => ({ load, reps, rir, target, setIndex: j, rest: 120, channel: 'tap' }));

describe('coach model (port of the reference tests)', () => {
	it('version et composantes actives', () => {
		expect(MODEL_VERSION).toMatch(/^coach-model\/3\./);
		expect(FEATURES).toEqual({
			censoredUpdates: true,
			rirBias: true,
			intraSessionDecay: true,
			fitK: false
		});
	});

	it('courbe reps <-> % de 1RM : coherente et inversible', () => {
		expect(pct(1, 30)).toBe(1);
		for (const n of [3, 8, 12, 20]) {
			const w = 20;
			const s = Math.log(w / pct(n, 30));
			expect(Math.abs(repsAtFailure(s, w, 30) - n)).toBeLessThan(1e-9);
		}
	});

	it('le filtre converge vers la vraie force avec des reserves declarees exactes', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(20) }); // starts at 20 kg, true strength 28 kg
		for (let t = 0; t < 12; t++) {
			const n = repsAtFailure(Math.log(28), 20, 30);
			f.updateSession(
				sess(20, Math.floor(n) - 2, n - (Math.floor(n) - 2)),
				{ rirTarget: 2 },
				t / 3
			);
		}
		expect(Math.abs(f.estimate().value - 28)).toBeLessThan(1.5);
		expect(f.confidence()).toBeGreaterThanOrEqual(4);
	});

	it('borne censuree : remonte une estimation trop basse, ne la fait jamais baisser', () => {
		const low = new StrengthFilter({ mode: 'loaded', s0: Math.log(15) });
		const before = low.m[0];
		low.updateSession(sess(14, 12, null, 12), { rirTarget: 2 }, 0); // 14 kg x 12 done, reserve unknown
		expect(low.m[0]).toBeGreaterThan(before);
		const high = new StrengthFilter({ mode: 'loaded', s0: Math.log(40) });
		const b2 = high.m[0];
		high.updateSession(sess(14, 8, null, 8), { rirTarget: 2 }, 0);
		expect(high.m[0]).toBeGreaterThanOrEqual(b2 - 1e-12);
	});

	it('"4+" est une borne basse : jamais lu comme une reserve exacte de 4', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) });
		const b = f.m[0];
		f.updateSession(sess(16, 8, 4, 8), { rirTarget: 2 }, 0); // 16 kg x 8 "4+": bound n >= 12, under the estimate
		expect(f.m[0]).toBeGreaterThanOrEqual(b - 1e-12);
	});

	it('decision : charges realisables, un pas au plus, jamais de hausse apres un echec', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(40) });
		const d1 = decideLoaded(f, { ...base, lastLoad: 14, lastFailed: false });
		expect(LOADS).toContain(d1.load);
		expect(d1.load).toBeLessThanOrEqual(16);
		const d2 = decideLoaded(f, { ...base, lastLoad: 14, lastFailed: true });
		expect(d2.load).toBeLessThanOrEqual(14);
		expect(d1.repsBySet).toHaveLength(3);
		expect(d1.repsBySet.every((r) => r >= 8 && r <= 12)).toBe(true);
	});

	it('decision : a la charge maximale, signal d’echelle (tempo, pause, variante) au lieu d’une hausse', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(45) });
		f.P[0][0] = 0.0004;
		const d = decideLoaded(f, { ...base, lastLoad: 24, lastFailed: false });
		expect(d.load).toBe(24);
		expect(d.ladder).toBe(true);
	});

	it('cibles par serie decroissantes avec la fatigue intra-seance', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) });
		const dec = new IntraSessionDecay();
		const d = decideLoaded(f, { ...base, lastLoad: null, lastFailed: false, decay: dec });
		for (let j = 1; j < 3; j++) expect(d.repsBySet[j]).toBeLessThanOrEqual(d.repsBySet[j - 1]);
		expect(dec.usefulRest()).toBeGreaterThanOrEqual(30);
		expect(dec.usefulRest()).toBeLessThanOrEqual(240);
	});

	it('determinisme : memes entrees, memes sorties', () => {
		const run = () => {
			const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(22) });
			const out = [];
			for (let t = 0; t < 8; t++) {
				f.updateSession(sess(16, 10, t % 2 ? 2 : null, 10), { rirTarget: 2, bias: 0.3 }, t / 3);
				out.push(decideLoaded(f, { ...base, lastLoad: 16, lastFailed: false }));
			}
			return JSON.stringify(out);
		};
		expect(run()).toBe(run());
	});

	it('poids du corps : quantile prudent, echelle quand le haut est sur', () => {
		const f = new StrengthFilter({ mode: 'bodyweight', s0: Math.log(30) });
		f.P[0][0] = 0.0004;
		const d = decideBodyweight(f, {
			lo: 10,
			hi: 15,
			rirTarget: 2,
			sets: 3,
			pStar: P_STAR.standard
		});
		expect(d.reps).toBe(15);
		expect(d.ladder).toBe(true);
	});

	it('transfert vers une variante plus difficile : moyenne abaissee, incertitude elargie', () => {
		const f = new StrengthFilter({ mode: 'bodyweight', s0: Math.log(20) });
		f.P[0][0] = 0.001;
		const g = transferPrior(f, 1.3);
		expect(Math.abs(Math.exp(g.m[0]) - 20 / 1.3)).toBeLessThan(1e-9);
		expect(g.P[0][0]).toBeGreaterThan(f.P[0][0]);
	});

	it('chute de performance : deux innovations <= -2 de suite', () => {
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(30) });
		f.P[0][0] = 0.0004;
		for (let t = 0; t < 2; t++) f.updateSession(sess(20, 3, 0, 10), { rirTarget: 2 }, t);
		expect(f.drop()).toBe(true);
	});

	it('biais de reserve : apprend un ecart systematique', () => {
		const b = new RirBias();
		for (let i = 0; i < 30; i++) b.observe(3, 1.5, 4);
		expect(b.value).toBeGreaterThan(1);
		expect(b.value).toBeLessThan(1.6);
	});

	it('fatigue musculaire : niveau, heure de retour a "pret"', () => {
		const m = new MuscleFatigue();
		m.add(0, 'back', 8);
		const l = m.level(24, 'back');
		expect(l.level).toBeGreaterThanOrEqual(1);
		expect(l.readyAtHours).toBeGreaterThan(24);
		expect(m.level(400, 'back').level).toBe(0);
	});

	it('tolerance : 3 refus divisent le pas par deux (regle de spec 03)', () => {
		const a = new Acceptance();
		for (let i = 0; i < 3; i++) a.observe(false);
		expect(a.stepFactor).toBe(0.5);
	});

	it('ajustement de k : a priori conserve sans reps variees', () => {
		const hist = [0, 1, 2].map((t) => ({
			sets: sess(16, 10, 2, 10),
			ctx: { rirTarget: 2 },
			tWeeks: t
		}));
		expect(fitK(hist, (k) => new StrengthFilter({ mode: 'loaded', s0: Math.log(25), k }))).toBe(30);
	});

	it('duree de seance estimee', () => {
		const d = new DurationModel();
		d.observe('rowing', 40, 100);
		const sec = d.estimate([{ ex: 'rowing', sets: 3, defaultRest: 120 }]);
		expect(sec).toBe(3 * 40 + 2 * 100 + 60);
	});
});
