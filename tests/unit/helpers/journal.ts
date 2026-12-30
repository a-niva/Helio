import type { ExerciseBlock, HelioEvent, NewEvent, SetResult } from '$lib/domain';

/** Monday 14 Dec 2026, 18:00 local time. */
export const MONDAY = new Date(2026, 11, 14, 18, 0).getTime();
export const DAY = 86_400_000;

const RESULT: SetResult = {
	mode: 'load_reps',
	load: { kind: 'implement', kg: 14, count: 2 },
	reps: 10,
	holdS: null,
	rir: 2,
	tempo: { eccentricS: 0, pauseS: 0 },
	side: 'both'
};

function block(exerciseId: string, sets: number): ExerciseBlock {
	return {
		blockId: 'b0',
		exerciseId,
		restS: 90,
		supersetWith: null,
		rung: 'reps',
		sets: Array.from({ length: sets }, (_, index) => ({
			index,
			mode: 'load_reps',
			load: RESULT.load,
			repsMin: 8,
			repsMax: 12,
			plannedReps: 10,
			holdS: null,
			tempo: RESULT.tempo,
			rirTarget: 2,
			source: 'coach',
			suggestionId: null
		}))
	};
}

/* Small chainable journal for tests: each call appends events at the current clock. */
let n = 0;

export function journal(start = MONDAY) {
	const events: HelioEvent[] = [];
	let now = start;
	const push = (e: NewEvent) => {
		now += 1000;
		events.push({ ...e, id: `j${n++}`, at: now, v: 1 } as HelioEvent);
	};
	const run = (
		sessionId: string,
		name: string,
		sets: number,
		free: boolean,
		exerciseId: string
	) => {
		push({
			type: 'SessionStarted',
			payload: {
				sessionId,
				readiness: null,
				plan: {
					sessionId,
					name,
					blocks: free ? [] : [block(exerciseId, sets)],
					estimatedMin: 30,
					checks: []
				}
			}
		});
		for (let i = 0; i < sets; i++)
			push({
				type: 'SetLogged',
				payload: {
					sessionId,
					blockId: 'b0',
					exerciseId,
					setIndex: i,
					result: RESULT,
					channel: 'tap',
					voiceFilled: []
				}
			});
	};
	const api = {
		events,
		at(t: number) {
			now = t;
			return api;
		},
		push(e: NewEvent) {
			push(e);
			return api;
		},
		planned(id: string, sets: number, name = 'Corps entier A', ex = 'dumbbell-bench-press') {
			run(id, name, sets, false, ex);
			return api;
		},
		free(id: string, sets: number, ex = 'dumbbell-bench-press') {
			run(id, 'Séance libre', sets, true, ex);
			return api;
		},
		end(sessionId: string) {
			push({ type: 'SessionEnded', payload: { sessionId, feeling: null } });
			return api;
		},
		abandon(sessionId: string) {
			push({ type: 'SessionAbandoned', payload: { sessionId } });
			return api;
		},
		undoAll(sessionId: string) {
			const logged = events.filter(
				(e) => e.type === 'SetLogged' && e.payload.sessionId === sessionId
			);
			for (const e of logged)
				push({ type: 'SetUndone', payload: { setEventId: e.id, channel: 'tap' } });
			return api;
		}
	};
	return api;
}
