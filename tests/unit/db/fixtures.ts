import type { ExerciseBlock, HelioEvent, NewEvent, PlannedSet, SetResult } from '$lib/domain';

export const plannedSet = (index: number): PlannedSet => ({
	index,
	mode: 'load_reps',
	load: { kind: 'implement', kg: 20, count: 2 },
	repsMin: 8,
	repsMax: 12,
	plannedReps: 10,
	holdS: null,
	tempo: { eccentricS: 0, pauseS: 0 },
	rirTarget: 2,
	source: 'coach',
	suggestionId: null
});

export const block = (blockId: string, exerciseId: string, nSets = 2): ExerciseBlock => ({
	blockId,
	exerciseId,
	sets: Array.from({ length: nSets }, (_, i) => plannedSet(i)),
	restS: 90,
	supersetWith: null,
	rung: 'load'
});

export const result = (reps: number, kg = 20): SetResult => ({
	mode: 'load_reps',
	load: { kind: 'implement', kg, count: 2 },
	reps,
	holdS: null,
	rir: 2,
	tempo: { eccentricS: 0, pauseS: 0 },
	side: 'both'
});

/** One sample of every event type, as NewEvent. */
export const sampleNewEvents = (): NewEvent[] => [
	{
		type: 'ProfileSet',
		payload: {
			profile: {
				goal: 'hypertrophy',
				experience: 'beginner',
				sessionsPerWeek: 3,
				sessionMinutes: 45,
				bodyKg: null
			}
		}
	},
	{
		type: 'EquipmentChanged',
		payload: { equipment: { items: [{ kind: 'bench', incline: true }, { kind: 'mat' }] } }
	},
	{ type: 'SettingChanged', payload: { key: 'voice.engine', value: 'webspeech' } },
	{
		type: 'SessionStarted',
		payload: {
			sessionId: 's1',
			readiness: 'normal',
			plan: {
				sessionId: 's1',
				name: 'Corps entier A',
				blocks: [block('b1', 'goblet-squat')],
				estimatedMin: 40,
				checks: []
			}
		}
	},
	{
		type: 'SetLogged',
		payload: {
			sessionId: 's1',
			blockId: 'b1',
			exerciseId: 'goblet-squat',
			setIndex: 0,
			result: result(10),
			channel: 'voice_counted',
			voiceFilled: [4]
		}
	},
	{
		type: 'SetCorrected',
		payload: { setEventId: 'x', patch: { reps: 9 }, channel: 'tap' }
	},
	{ type: 'SetUndone', payload: { setEventId: 'x', channel: 'voice_announced' } },
	{
		type: 'RestEnded',
		payload: { sessionId: 's1', afterSetEventId: 'x', plannedS: 90, actualS: 75, skipped: false }
	},
	{
		type: 'ExerciseSwapped',
		payload: { sessionId: 's1', blockId: 'b1', fromId: 'a', toId: 'b', reason: 'pain' }
	},
	{ type: 'ExerciseSkipped', payload: { sessionId: 's1', blockId: 'b1', reason: null } },
	{
		type: 'BlockAdded',
		payload: { sessionId: 's1', block: block('b9', 'row'), afterBlockId: 'b1' }
	},
	{ type: 'CautionReported', payload: { zone: 'knee', exerciseId: null } },
	{
		type: 'SuggestionShown',
		payload: {
			suggestion: {
				id: 'sg1',
				exerciseId: 'goblet-squat',
				sessionId: null,
				field: 'load',
				value: 22,
				previous: 20,
				reasonKey: 'load.up',
				reason: 'Tu as tout réussi.',
				data: [{ label: '12 déc.', value: '20 kg × 10', note: null }],
				confidence: 4,
				rung: 'load',
				engineVersion: '1'
			}
		}
	},
	{
		type: 'SuggestionResolved',
		payload: { suggestionId: 'sg1', outcome: 'modified', finalValue: { kg: 21 } }
	},
	{ type: 'CoachOverride', payload: { exerciseId: 'goblet-squat', locked: true } },
	{ type: 'DeloadDecision', payload: { weekStart: 1700000000000, decision: 'postponed' } },
	{ type: 'SessionEnded', payload: { sessionId: 's1', feeling: 'ok' } },
	{ type: 'SessionAbandoned', payload: { sessionId: 's2' } }
];

/** Build events with deterministic ids/timestamps (no DB). */
export function makeLog(es: NewEvent[], startAt = 1000, stepMs = 1000): HelioEvent[] {
	return es.map(
		(e, i) =>
			({
				id: `e${i}`,
				at: startAt + i * stepMs,
				v: 1,
				type: e.type,
				payload: e.payload
			}) as HelioEvent
	);
}
