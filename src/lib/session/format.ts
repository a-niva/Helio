import { exerciseById } from '$lib/catalog';
import type { Equipment, Load, PlannedSet, SetResult } from '$lib/domain';
import { formatDuration, formatNumber, fmtKg, fmtRange, fmtScheme, fmtSets } from '$lib/ui/format';

const NBSP = '\u00a0';

export function bandLabel(equipment: Equipment, levelId: string): string {
	for (const item of equipment.items)
		if (item.kind === 'bands') {
			const level = item.levels.find((l) => l.id === levelId);
			if (level) return `élastique ${level.label}`;
		}
	return 'élastique';
}

/** Short load text: "20 kg", "2 × 12 kg", "+ 5 kg", "poids du corps". */
export function formatLoad(load: Load, equipment: Equipment): string {
	switch (load.kind) {
		case 'none':
			return 'poids du corps';
		case 'implement':
			return load.count === 2 ? fmtSets(2, load.kg) : fmtKg(load.kg);
		case 'barbell':
			return fmtKg(load.totalKg);
		case 'added':
			return `+${NBSP}${fmtKg(load.kg)}`;
		case 'band':
			return bandLabel(equipment, load.levelId);
	}
}

/** "45 s", or "2 × 14 kg · 30 s" when the hold carries a load. */
export function formatHold(load: Load, holdS: number | null, equipment: Equipment): string {
	const time = `${formatNumber(holdS ?? 0)}${NBSP}s`;
	return load.kind === 'none' ? time : `${formatLoad(load, equipment)} · ${time}`;
}

/** "20 kg × 12", "12 reps", "45 s", "2 × 14 kg · 30 s" (loaded hold or carry). */
export function formatResult(
	r: Pick<SetResult, 'mode' | 'load' | 'reps' | 'holdS'>,
	equipment: Equipment
): string {
	if (r.mode === 'isometric') return formatHold(r.load, r.holdS, equipment);
	if (r.load.kind === 'none') return `${r.reps ?? 0}${NBSP}reps`;
	return `${formatLoad(r.load, equipment)}${NBSP}×${NBSP}${r.reps ?? 0}`;
}

export function formatPlanned(s: PlannedSet, equipment: Equipment): string {
	if (s.mode === 'isometric') return formatHold(s.load, s.holdS, equipment);
	return formatResult(
		{ mode: s.mode, load: s.load, reps: s.plannedReps ?? s.repsMax, holdS: null },
		equipment
	);
}

/** Target line: "4 séries · 10–15 · 2 en réserve", "3 séries · 45 s". */
export function formatTarget(sets: PlannedSet[]): string {
	const first = sets[0];
	if (!first) return '';
	const n = sets.length;
	const rir = first.rirTarget !== null ? ` · ${first.rirTarget} en réserve` : '';
	if (first.mode === 'isometric')
		return `${fmtScheme(n, `${formatNumber(first.holdS ?? 0)}${NBSP}s`)}${rir}`;
	const range =
		first.repsMin !== null && first.repsMax !== null
			? fmtRange(first.repsMin, first.repsMax)
			: `${first.plannedReps ?? '?'}`;
	return `${fmtScheme(n, range)}${rir}`;
}

export function exerciseName(exerciseId: string): string {
	return exerciseById(exerciseId)?.name ?? exerciseId;
}

export function formatClock(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const h = Math.floor(total / 3600);
	return h > 0
		? `${h}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
		: formatDuration(total);
}

/** « 2/3 » in a plan; just « 4 » for an exercise with no planned number of sets. */
export function setLabel(cur: {
	open: boolean;
	number: number;
	setIndex: number;
	setCount: number;
}): string {
	return cur.open ? `${cur.number}` : `${cur.setIndex + 1}/${cur.setCount}`;
}
