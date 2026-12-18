import { achievableLoads, nearestAchievable } from '$lib/catalog';
import type {
	Equipment,
	Exercise,
	ExerciseBlock,
	Load,
	PlannedSet,
	ProgressionRung,
	SessionPlan,
	Tempo
} from '$lib/domain';

interface DemoBlock {
	exerciseId: string;
	sets: number;
	repsMin: number | null;
	repsMax: number | null;
	plannedReps: number | null;
	holdS: number | null;
	loadKg: number | null;
	rung: ProgressionRung;
	tempo?: Tempo;
}

export interface DemoOptions {
	/** 3 exercises x 3 sets (no isometric): the e2e fixture. */
	compact?: boolean;
	/** With compact: the first exercise is « Soulevé de terre roumain haltères » (long-name fixture). */
	longName?: boolean;
}

const DEMO: DemoBlock[] = [
	{
		exerciseId: 'push-up',
		sets: 4,
		repsMin: 10,
		repsMax: 15,
		plannedReps: 12,
		holdS: null,
		loadKg: null,
		rung: 'reps'
	},
	{
		exerciseId: 'goblet-squat',
		sets: 3,
		repsMin: 10,
		repsMax: 12,
		plannedReps: 12,
		holdS: null,
		loadKg: 20,
		rung: 'load'
	},
	{
		exerciseId: 'one-arm-dumbbell-row',
		sets: 3,
		repsMin: 10,
		repsMax: 12,
		plannedReps: 12,
		holdS: null,
		loadKg: 20,
		rung: 'tempo',
		tempo: { eccentricS: 3, pauseS: 1 }
	},
	{
		exerciseId: 'plank',
		sets: 3,
		repsMin: null,
		repsMax: null,
		plannedReps: null,
		holdS: 45,
		loadKg: null,
		rung: 'load'
	}
];

function loadFor(equipment: Equipment, exercise: Exercise, kg: number | null): Load {
	if (kg === null) return { kind: 'none' };
	return (
		nearestAchievable(equipment, exercise, kg, 'nearest') ??
		achievableLoads(equipment, exercise)[0] ?? { kind: 'none' }
	);
}

/** Deterministic fixture session, used until the coach plans real ones. */
export function buildDemoPlan(
	catalog: readonly Exercise[],
	equipment: Equipment,
	now: number,
	opts: DemoOptions = {}
): SessionPlan {
	const rows = opts.compact
		? DEMO.filter((d) => d.exerciseId !== 'plank').map((d, i) => ({
				...d,
				sets: 3,
				...(opts.longName && i === 0
					? { exerciseId: 'romanian-deadlift', loadKg: 20, rung: 'load' as const }
					: {})
			}))
		: DEMO;
	const blocks: ExerciseBlock[] = rows.map((d, i) => {
		const exercise = catalog.find((x) => x.id === d.exerciseId);
		if (!exercise) throw new Error(`Unknown demo exercise: ${d.exerciseId}`);
		const load = loadFor(equipment, exercise, d.loadKg);
		const sets: PlannedSet[] = Array.from({ length: d.sets }, (_, index) => ({
			index,
			mode: exercise.mode,
			load,
			repsMin: d.repsMin,
			repsMax: d.repsMax,
			plannedReps: d.plannedReps,
			holdS: d.holdS,
			tempo: d.tempo ?? { eccentricS: 0, pauseS: 0 },
			rirTarget: exercise.mode === 'isometric' ? null : 2,
			source: 'last_time',
			suggestionId: null
		}));
		return {
			blockId: `b${i + 1}`,
			exerciseId: exercise.id,
			sets,
			restS: exercise.defaultRestS,
			supersetWith: null,
			rung: d.rung
		};
	});
	const totalS = blocks.reduce((acc, b) => acc + b.sets.length * (40 + b.restS), 0);
	return {
		sessionId: `demo-${now}`,
		name: opts.compact ? 'Corps entier A' : 'Séance de démonstration',
		blocks,
		estimatedMin: Math.round(totalS / 60),
		checks: []
	};
}
