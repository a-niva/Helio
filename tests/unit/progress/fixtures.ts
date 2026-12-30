import type { HelioEvent, Equipment, Load, SetResult } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';

export const EQUIPMENT: Equipment = {
	items: [
		{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
		{ kind: 'pullup_bar' }
	]
};
export const SETTINGS = DEFAULT_SETTINGS;
export const DAY = 86_400_000;
// Monday 14 Dec 2026, 18:00 local time.
export const NOW = new Date(2026, 11, 14, 18, 0).getTime();

let n = 0;
const ev = (type: string, at: number, payload: unknown) =>
	({ id: `e${++n}`, at, v: 1, type, payload }) as unknown as HelioEvent;

export const kgLoad = (kg: number): Load => ({ kind: 'implement', kg, count: 1 });

export function result(
	reps: number,
	load: Load = { kind: 'none' },
	holdS: number | null = null
): SetResult {
	return {
		mode: holdS !== null ? 'isometric' : load.kind === 'none' ? 'bodyweight_reps' : 'load_reps',
		load,
		reps: holdS !== null ? null : reps,
		holdS,
		rir: 2,
		tempo: { eccentricS: 0, pauseS: 0 },
		side: 'both'
	};
}

export interface FixtureSession {
	id: string;
	at: number;
	name?: string;
	exerciseId: string;
	sets: SetResult[];
	end?: boolean;
}

/** SessionStarted, SetLogged × n, SessionEnded. Returns the events and the SetLogged ids. */
export function sessionEvents(s: FixtureSession): HelioEvent[] {
	const out: HelioEvent[] = [
		ev('SessionStarted', s.at, {
			sessionId: s.id,
			readiness: null,
			plan: {
				sessionId: s.id,
				name: s.name ?? 'Corps entier A',
				// An empty plan means a free session: a planned one holds at least one block.
				blocks:
					s.name === 'Séance libre'
						? []
						: [
								{
									blockId: 'b0',
									exerciseId: s.exerciseId,
									sets: [],
									restS: 90,
									supersetWith: null,
									rung: null
								}
							],
				estimatedMin: 30,
				checks: []
			}
		})
	];
	s.sets.forEach((r, i) => {
		const e = ev('SetLogged', s.at + (i + 1) * 120_000, {
			sessionId: s.id,
			blockId: 'b1',
			exerciseId: s.exerciseId,
			setIndex: i,
			result: r,
			channel: 'tap',
			voiceFilled: []
		});
		e.id = `${s.id}-set${i}`;
		out.push(e);
	});
	if (s.end !== false)
		out.push(ev('SessionEnded', s.at + 40 * 60_000, { sessionId: s.id, feeling: null }));
	return out;
}

export const suggestion = (id: string, exerciseId: string | null) =>
	ev('SuggestionShown', NOW - DAY, { suggestion: { id, exerciseId } });
export const resolved = (
	id: string,
	outcome: 'accepted' | 'modified' | 'refused',
	at = NOW - DAY
) => ev('SuggestionResolved', at, { suggestionId: id, outcome, finalValue: null });
