import { coachEngine, createEnv } from '$lib/coach';
import { applyGuards } from '$lib/coach/decisions/guards';
import { seedFrom, targetFor } from '$lib/coach/decisions/progression';
import { MUSCLE_LABEL } from '$lib/coach/zones';
import type {
	BodyZone,
	CoachContext,
	Equipment,
	HelioEvent,
	PlannedSet,
	SwapReason,
	Suggestion
} from '$lib/domain';
import { startValue } from './format';

export const SWAP_ALTERNATIVES = 3;

export const SWAP_REASONS: { id: SwapReason; label: string }[] = [
	{ id: 'no_equipment', label: 'Pas le matériel' },
	{ id: 'pain', label: 'Douleur' },
	{ id: 'not_today', label: 'Pas envie' },
	{ id: 'too_hard', label: 'Trop dur' }
];

/** The 9 zones of the pain silhouette (E08-02), in reading order. */
export const PAIN_ZONES: { zone: Exclude<BodyZone, 'other'>; label: string }[] = [
	{ zone: 'neck', label: 'Cou' },
	{ zone: 'shoulder', label: 'Épaule' },
	{ zone: 'elbow', label: 'Coude' },
	{ zone: 'wrist', label: 'Poignet' },
	{ zone: 'upper_back', label: 'Haut du dos' },
	{ zone: 'lower_back', label: 'Bas du dos' },
	{ zone: 'hip', label: 'Hanche' },
	{ zone: 'knee', label: 'Genou' },
	{ zone: 'ankle', label: 'Cheville' }
];

export function zoneLabels(zones: readonly BodyZone[]): string {
	return PAIN_ZONES.filter((z) => zones.includes(z.zone))
		.map((z) => z.label)
		.join(', ');
}

/** The journal as it will be once the pain zones are written, so that alternatives can react to them. */
export function withCautions(
	ctx: CoachContext,
	zones: readonly BodyZone[],
	exerciseId: string
): CoachContext {
	if (!zones.length) return ctx;
	const extra = zones.map(
		(zone, i) =>
			({
				id: `preview-${i}`,
				at: ctx.now,
				v: 1,
				type: 'CautionReported',
				payload: { zone, exerciseId }
			}) as HelioEvent
	);
	return { ...ctx, events: [...ctx.events, ...extra] };
}

export interface SwapRow {
	exerciseId: string;
	name: string;
	why: string;
	/** Starting value, single format (E08-03). */
	value: string;
	/** Sets of the new block, from the coach's starting value. */
	sets: PlannedSet[];
	suggestion: Suggestion;
}

/**
 * Feasible alternatives with their starting values. `template` is the block being replaced: its
 * number of sets and its reserve carry over.
 */
export function swapRows(
	ctx: CoachContext,
	exerciseId: string,
	reason: SwapReason | null,
	template: readonly PlannedSet[],
	equipment: Equipment
): SwapRow[] {
	const env = createEnv(ctx);
	const orig = env.port.byId(exerciseId);
	if (!orig) return [];
	const origSeed = seedFrom(env, orig, 1);
	const rows: SwapRow[] = [];
	for (const alt of coachEngine.alternatives(ctx, exerciseId, reason)) {
		const ex = env.port.byId(alt.exerciseId);
		if (!ex) continue;
		const own = env.j.exSessions(ex.id).length > 0;
		const t = applyGuards(env, targetFor(env, ex, null, own ? null : origSeed));
		const iso = ex.mode === 'isometric';
		const count = Math.max(1, template.length);
		const sets: PlannedSet[] = Array.from({ length: count }, (_, k) => ({
			index: k,
			mode: ex.mode,
			load: t.load,
			repsMin: iso ? null : t.repsMin,
			repsMax: iso ? null : t.repsMax,
			plannedReps: iso
				? null
				: (t.repsBySet?.[Math.min(k, t.repsBySet.length - 1)] ?? t.plannedReps),
			holdS: iso ? t.holdS : null,
			tempo: t.tempo,
			rirTarget: t.rirTarget,
			source: 'coach',
			suggestionId: alt.startingSuggestion.id
		}));
		rows.push({
			exerciseId: ex.id,
			name: ex.name,
			why: alt.why,
			value: startValue(t.load, iso ? null : t.plannedReps, iso ? t.holdS : null, equipment),
			sets,
			suggestion: alt.startingSuggestion
		});
	}
	return rows.slice(0, SWAP_ALTERNATIVES);
}

/** « Épaules · même mouvement » style caption, from the coach's `why`. */
export function muscleOf(ctx: CoachContext, exerciseId: string): string {
	const m = ctx.catalog.find((e) => e.id === exerciseId)?.primary[0];
	return m ? MUSCLE_LABEL[m] : '';
}
