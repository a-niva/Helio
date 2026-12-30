import { describe, expect, it } from 'vitest';
import {
	PAIN_ZONES,
	SWAP_REASONS,
	sharedWhy,
	swapRows,
	withCautions,
	zoneLabels
} from '$lib/coach-view';
import { coachEngine } from '$lib/coach';
import { baseContext } from './helpers';

const VALUE =
	/^(élastique .+\u00a0×\u00a0\d+|(2\u00a0×\u00a0)?[\d,]+\u00a0kg|\+\u00a0[\d,]+\u00a0kg|×\u00a0\d+|\d+\u00a0s)$/;

function pushBlock() {
	const ctx = baseContext();
	const plan = coachEngine.planSession(ctx, { availableMin: 45, readiness: null });
	const block =
		plan.blocks.find((b) =>
			[
				'bench-press',
				'dumbbell-bench-press',
				'push-up',
				'overhead-press',
				'dumbbell-shoulder-press'
			].includes(b.exerciseId)
		) ?? plan.blocks[0];
	return { ctx, block };
}

describe('sharedWhy', () => {
	it('gives the common reason only when every row has the same one', () => {
		expect(sharedWhy([{ why: 'a' }, { why: 'a' }])).toBe('a');
		expect(sharedWhy([{ why: 'a' }, { why: 'b' }])).toBeNull();
		expect(sharedWhy([{ why: 'a' }])).toBeNull();
	});
});

describe('S09 : alternatives', () => {
	it('3 alternatives faisables, valeur au format unique, sets de départ', () => {
		const { ctx, block } = pushBlock();
		const rows = swapRows(ctx, block.exerciseId, null, block.sets, ctx.equipment);
		expect(rows.length).toBeGreaterThan(0);
		expect(rows.length).toBeLessThanOrEqual(3);
		for (const r of rows) {
			expect(r.exerciseId).not.toBe(block.exerciseId);
			expect(r.value, r.name).toMatch(VALUE);
			expect(r.sets).toHaveLength(block.sets.length);
			expect(r.sets[0].suggestionId).toBe(r.suggestion.id);
			expect(r.sets[0].source).toBe('coach');
			expect(r.sets.map((s) => s.index)).toEqual(r.sets.map((_, i) => i));
		}
	});

	it('neuf zones de douleur, motifs facultatifs', () => {
		expect(PAIN_ZONES).toHaveLength(9);
		expect(new Set(PAIN_ZONES.map((z) => z.zone)).size).toBe(9);
		expect(SWAP_REASONS.map((r) => r.label)).toEqual([
			'Pas le matériel',
			'Douleur',
			'Pas envie',
			'Trop dur'
		]);
		expect(zoneLabels(['knee', 'shoulder'])).toBe('Épaule, Genou');
	});

	it('douleur à l’épaule : le journal prévisionnel porte la zone et allège les départs', () => {
		const { ctx, block } = pushBlock();
		const calm = swapRows(ctx, block.exerciseId, 'pain', block.sets, ctx.equipment);
		const pain = withCautions(ctx, ['shoulder'], block.exerciseId);
		expect(pain.events.at(-1)).toMatchObject({
			type: 'CautionReported',
			payload: { zone: 'shoulder' }
		});
		expect(ctx.events.some((e) => e.type === 'CautionReported')).toBe(false);
		const hurt = swapRows(pain, block.exerciseId, 'pain', block.sets, ctx.equipment);
		expect(hurt.length).toBeGreaterThan(0);
		// same exercise, lighter: higher reserve (+2) or lower load
		expect(calm.length).toBeGreaterThan(0);
		const common = hurt.find((h) => calm.some((c) => c.exerciseId === h.exerciseId));
		expect(common).toBeDefined();
		const before = calm.find((c) => c.exerciseId === common!.exerciseId)!;
		const lighter =
			(common!.sets[0].rirTarget ?? 0) > (before.sets[0].rirTarget ?? 0) ||
			common!.value !== before.value;
		expect(lighter).toBe(true);
	});

	it('sans zone, le contexte est inchangé', () => {
		const { ctx, block } = pushBlock();
		expect(withCautions(ctx, [], block.exerciseId)).toBe(ctx);
	});
});
