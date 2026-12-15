import { describe, expect, it } from 'vitest';
import { coachEngine } from '$lib/coach';
import { buildWhy } from '$lib/coach-view';
import { EXERCISES } from '$lib/catalog';
import type { CoachContext, Equipment, HelioEvent } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 5, 18);
const equipment: Equipment = {
	items: [{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 }]
};

/** Three sessions of goblet squat at the heaviest dumbbell, top of the rep range reached. */
function history(): HelioEvent[] {
	const out: HelioEvent[] = [];
	let n = 0;
	for (let s = 0; s < 4; s++) {
		const sessionId = `h${s}`;
		const at = T0 + s * 3 * DAY;
		out.push({
			id: `ss${n++}`,
			at,
			v: 1,
			type: 'SessionStarted',
			payload: {
				sessionId,
				readiness: null,
				plan: { sessionId, name: 'x', estimatedMin: 30, checks: [], blocks: [] }
			}
		});
		for (let i = 0; i < 3; i++)
			out.push({
				id: `e${n++}`,
				at: at + 60_000 * (i + 1),
				v: 1,
				type: 'SetLogged',
				payload: {
					sessionId,
					blockId: `${sessionId}-b0`,
					exerciseId: 'goblet-squat',
					setIndex: i,
					result: {
						mode: 'load_reps',
						load: { kind: 'implement', kg: 24, count: 1 },
						reps: 15,
						holdS: null,
						rir: 3,
						tempo: { eccentricS: 0, pauseS: 0 },
						side: 'both'
					},
					channel: 'tap',
					voiceFilled: []
				}
			});
		out.push({
			id: `se${n++}`,
			at: at + 600_000,
			v: 1,
			type: 'SessionEnded',
			payload: { sessionId, feeling: null }
		});
	}
	return out;
}

describe('13-4 exercice à charge maximale', () => {
	it('la suggestion porte un barreau de l’échelle, courant dans S14', () => {
		const ctx: CoachContext = {
			now: T0 + 14 * DAY,
			events: history(),
			catalog: EXERCISES,
			equipment,
			settings: DEFAULT_SETTINGS
		};
		const plan = coachEngine.planSessionDetailed(ctx, { availableMin: 60, readiness: null });
		const s = plan.suggestions.find((x) => x.exerciseId === 'goblet-squat' && x.rung !== null);
		expect(
			s,
			JSON.stringify(plan.suggestions.map((x) => [x.exerciseId, x.field, x.rung]))
		).toBeDefined();
		const view = buildWhy(s!, equipment);
		expect(view.ladder).not.toBeNull();
		expect(view.ladder!.filter((c) => c.current)).toHaveLength(1);
		expect(view.ladder!.find((c) => c.current)!.rung).toBe(s!.rung);
		expect(view.reason.split(/\s+/).length).toBeLessThanOrEqual(25);
	});
});
