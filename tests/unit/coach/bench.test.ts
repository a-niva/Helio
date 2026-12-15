// Test bench of ml/MODELE.md section 7, reduced, with the acceptance criteria of section 9.
import { describe, expect, it } from 'vitest';
import { decideLoaded } from '../../../src/lib/coach/decisions/probability';
import { StrengthFilter, type ModelSet } from '../../../src/lib/coach/estimators/model';
import { coachA, coachC, runBodyweight, runLoaded } from './bench';

const N = 300;
const LOADS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

describe('model test bench (reduced) against the acceptance criteria of ml/MODELE.md section 9', () => {
	const A = runLoaded(N, coachA);
	const C = runLoaded(N, coachC);
	const bwA = runBodyweight(N, false);
	const bwC = runBodyweight(N, true);
	const pc = (x: number) => (100 * x).toFixed(1) + ' %';

	it('reports the table', () => {
		console.info(
			`bench N=${N}  A: cible ${pc(A.inTarget)} échecs ${pc(A.fail)} faciles ${pc(A.easy)}\n` +
				`            C: cible ${pc(C.inTarget)} échecs ${pc(C.fail)} faciles ${pc(C.easy)} ` +
				`(3 premières sem. ${pc(C.early)}, fin ${pc(C.late)}, erreur ${C.mae.toFixed(2)}, gain ${pc(C.gain)})\n` +
				`  poids du corps A: cible ${pc(bwA.inTarget)}  C: cible ${pc(bwC.inTarget)} échecs ${pc(bwC.fail)}`
		);
		expect(C.coach).toContain('modèle v3');
	});

	it('puts at least 35 % of the sets in the target', () => {
		expect(C.inTarget).toBeGreaterThanOrEqual(0.35);
	});
	it('fails at most 2 % of the sets', () => {
		expect(C.fail).toBeLessThanOrEqual(0.02);
	});
	it('has at most 15 % of too easy sets', () => {
		expect(C.easy).toBeLessThanOrEqual(0.15);
	});
	it('puts at least twice as many sets in the target as the classic double progression', () => {
		expect(C.inTarget / A.inTarget).toBeGreaterThanOrEqual(2);
		expect(bwC.inTarget / bwA.inTarget).toBeGreaterThanOrEqual(2);
	});
	it('never proposes an unachievable load, a rise of more than one step, or a rise after a failure', () => {
		expect(C.unachievable).toBe(0);
		expect(C.stepUps).toBe(0);
		expect(C.upAfterFailure).toBe(0);
	});
	it('replays to identical suggestions', () => {
		const runTrace = () => {
			const trace: string[] = [];
			runLoaded(40, () => coachC(trace));
			return trace.join('|');
		};
		const a = runTrace();
		expect(a.length).toBeGreaterThan(1000);
		expect(runTrace()).toBe(a);
	});
	it('recomputes in under 1 ms after a set, and replays a year of one exercise in under 50 ms', () => {
		const decide = (f: StrengthFilter) =>
			decideLoaded(f, {
				loads: LOADS,
				lastLoad: 16,
				lastFailed: false,
				lo: 8,
				hi: 12,
				rirTarget: 2,
				sets: 3,
				pStar: 0.7
			});
		const f = new StrengthFilter({ mode: 'loaded', s0: Math.log(25) });
		const set = (j: number): ModelSet => ({
			load: 16,
			reps: 10,
			rir: 2,
			target: 10,
			setIndex: j,
			rest: 120
		});
		for (let t = 0; t < 30; t++) f.updateSession([set(0), set(1), set(2)], { rirTarget: 2 }, t / 3);
		const t0 = performance.now();
		for (let i = 0; i < 200; i++) {
			f.updateSession([set(0)], { rirTarget: 2 }, 10 + i / 100);
			decide(f);
		}
		expect((performance.now() - t0) / 200).toBeLessThan(1);
		const t1 = performance.now();
		const g = new StrengthFilter({ mode: 'loaded', s0: Math.log(25) });
		for (let t = 0; t < 156; t++)
			g.updateSession([set(0), set(1), set(2)], { rirTarget: 2 }, t / 3);
		expect(performance.now() - t1).toBeLessThan(50);
	});
});
