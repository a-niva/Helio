import { describe, expect, it } from 'vitest';
import {
	familyChips,
	familyRows,
	pickRow,
	proposedRows,
	readyLabel,
	recentRows,
	type PickInput,
	type PickRow
} from '$lib/coach-view';
import { exerciseById } from '$lib/catalog';
import { isFeasible } from '$lib/catalog/equipment';
import { familyOf } from '$lib/catalog/families';
import { affinities } from '$lib/coach/estimators/habits';
import { createEnv } from '$lib/coach';
import type { CoachContext } from '$lib/domain';
import { baseContext } from './helpers';

const SID = 'F1';

function input(ctx: CoachContext, sessionId: string | null = SID): PickInput {
	return { ctx, equipment: ctx.equipment, sessionId };
}

/** A free session in which `rows` were picked (block `x<n>`) and all their sets done. */
function withDone(rows: PickRow[]): object[] {
	const evs: object[] = [
		{
			type: 'SessionStarted',
			payload: {
				sessionId: SID,
				plan: { sessionId: SID, name: 'Séance libre', blocks: [], estimatedMin: 0, checks: [] },
				readiness: null
			}
		}
	];
	rows.forEach((r, i) => {
		const blockId = `x${i + 1}`;
		evs.push({
			type: 'BlockAdded',
			payload: {
				sessionId: SID,
				block: {
					blockId,
					exerciseId: r.exerciseId,
					sets: r.sets,
					restS: r.restS,
					supersetWith: null,
					rung: 'reps'
				},
				afterBlockId: i ? `x${i}` : null
			}
		});
		for (const s of r.sets)
			evs.push({
				type: 'SetLogged',
				payload: {
					sessionId: SID,
					blockId,
					exerciseId: r.exerciseId,
					setIndex: s.index,
					result: {
						mode: s.mode,
						load: s.load,
						reps: s.plannedReps,
						holdS: s.holdS,
						rir: null,
						tempo: s.tempo,
						side: 'both'
					},
					channel: 'tap',
					voiceFilled: []
				}
			});
	});
	return evs;
}

describe('S27 : sélecteur d’exercice', () => {
	it('« Proposé » : 3 exercices faisables, familles distinctes, valeurs du coach', () => {
		const ctx = baseContext();
		const rows = proposedRows(input(ctx, null));
		expect(rows).toHaveLength(3);
		expect(new Set(rows.map((r) => familyOf(exerciseById(r.exerciseId)!))).size).toBe(3);
		for (const r of rows) {
			expect(isFeasible(ctx.equipment, exerciseById(r.exerciseId)!)).toBe(true);
			expect(r.why).toBeTruthy();
			expect(r.value).not.toBe('');
			expect(r.sets.length).toBeGreaterThan(0);
			expect(r.sets.every((s) => s.source === 'coach' && s.suggestionId === r.suggestion.id)).toBe(
				true
			);
		}
	});

	it('« Proposé » écarte les exercices déjà faits et complète la séance', () => {
		const first = proposedRows(input(baseContext(), null));
		const ctx = baseContext(withDone([first[0]]));
		const next = proposedRows(input(ctx));
		expect(next.map((r) => r.exerciseId)).not.toContain(first[0].exerciseId);
		expect(next[0].why).toMatch(/séance/);
	});

	it('accorde « prêt » avec le muscle', () => {
		expect(readyLabel('shoulders')).toBe('Épaules prêtes');
		expect(readyLabel('quads')).toBe('Cuisses prêtes');
		expect(readyLabel('back')).toBe('Dos prêt');
		expect(readyLabel('chest')).toBe('Pectoraux prêts');
	});

	it('« Récents » : derniers exercices distincts, du plus récent au plus ancien', () => {
		const picks = proposedRows(input(baseContext(), null)).slice(0, 2);
		const ctx = baseContext(withDone(picks));
		const recent = recentRows(input(ctx));
		expect(recent.map((r) => r.exerciseId)).toEqual([picks[1].exerciseId, picks[0].exerciseId]);
		expect(recent[0].doneSets).toBe(picks[1].sets.length);
		expect(recentRows(input(ctx), [picks[1].exerciseId]).map((r) => r.exerciseId)).toEqual([
			picks[0].exerciseId
		]);
	});

	it('familles : chaque ligne appartient à la famille et reste faisable', () => {
		const ctx = baseContext();
		const chips = familyChips(input(ctx, null));
		expect(chips).toHaveLength(10);
		const pull = familyRows(input(ctx, null), 'pullup');
		expect(pull.length).toBeGreaterThan(0);
		for (const r of pull) {
			const ex = exerciseById(r.exerciseId)!;
			expect(familyOf(ex)).toBe('pullup');
			expect(isFeasible(ctx.equipment, ex)).toBe(true);
		}
	});

	it('exercice infaisable : aucune ligne', () => {
		const ctx = baseContext();
		const infeasible = ctx.catalog.find((ex) => !isFeasible(ctx.equipment, ex))!;
		expect(pickRow(input(ctx, null), infeasible.id)).toBeNull();
		expect(pickRow(input(ctx, null), 'push-up')?.sets.length).toBeGreaterThanOrEqual(2);
	});

	it('un exercice choisi librement et fait gagne de l’affinité', () => {
		const row = pickRow(input(baseContext(), null), 'push-up')!;
		const ctx = baseContext(withDone([row]));
		const env = createEnv(ctx);
		expect(affinities(env.j).get('push-up')).toBeCloseTo(0.3);
	});
});
