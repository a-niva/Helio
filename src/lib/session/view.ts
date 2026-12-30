import { isOpenBlock } from './blocks';
import {
	effectiveSets,
	type BlockState,
	type EffectiveSet,
	type LastPerformance,
	type SessionState
} from '$lib/db';
import type { Equipment, Exercise, HelioEvent, Tempo } from '$lib/domain';
import type { RailStatus } from '$lib/ui';
import { STR, fmt } from '$lib/ui/strings.fr';
import { fmtScheme, formatNumber } from '$lib/ui/format';
import { exerciseName, formatResult } from './format';

const NBSP = '\u00a0';

/** A skipped block that was put back is shown through its copy (`<id>+n`). */
function hasCopy(session: SessionState, b: BlockState): boolean {
	const base = b.block.blockId.split('+')[0];
	return session.blocks
		.slice(session.blocks.indexOf(b) + 1)
		.some((x) => x.block.blockId.split('+')[0] === base);
}

export function visibleBlocks(session: SessionState): BlockState[] {
	return session.blocks.flatMap((b) => {
		if (!b.skipped || !hasCopy(session, b)) return [b];
		if (b.sets.length === 0) return [];
		// what was done before the block was rewritten stays on show, as done
		const sets = b.block.sets.slice(0, b.sets.length);
		return [{ ...b, block: { ...b.block, sets }, skipped: false }];
	});
}

/**
 * Every planned set was done. Open exercises have no planned total; a free session is never
 * « complete ».
 */
export function planComplete(session: SessionState): boolean {
	if (session.free) return false;
	return visibleBlocks(session)
		.filter((b) => !isOpenBlock(b.block.blockId))
		.every((b) => !b.skipped && b.sets.length >= b.block.sets.length);
}

/** One status per set, grouped per exercise (SessionRail input, E04-01). */
export function railGroups(session: SessionState): RailStatus[][] {
	const cur = session.position?.blockId;
	return visibleBlocks(session).map((b) =>
		b.block.sets.map((_, i): RailStatus => {
			if (b.sets.some((s) => s.setIndex === i)) return 'done';
			if (b.skipped) return 'skipped';
			return b.block.blockId === cur && i === b.sets.length ? 'current' : 'todo';
		})
	);
}

/** Index in the flattened rail of the set done last (shared element of M-03). */
export function railIndexOf(session: SessionState, set: EffectiveSet | null): number {
	if (!set) return -1;
	let n = 0;
	for (const b of visibleBlocks(session)) {
		if (b.block.blockId === set.blockId) return n + set.setIndex;
		n += b.block.sets.length;
	}
	return -1;
}

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });

/** "Dernière fois · jeudi 24 kg × 11" (E04-01), null without history. */
export function lastTimeLine(
	previous: LastPerformance | null,
	setIndex: number,
	equipment: Equipment
): string | null {
	if (!previous || previous.sets.length === 0) return null;
	const s = previous.sets[Math.min(setIndex, previous.sets.length - 1)];
	return `Dernière fois · ${DAY.format(previous.endedAt)} ${formatResult(s.result, equipment).replace(/ /g, NBSP)}`;
}

/** L-21: "Descente en 3 s · Pause 1 s en bas"; null for a free tempo. */
export function tempoCue(t: Tempo): string | null {
	const parts: string[] = [];
	if (t.eccentricS > 0) parts.push(fmt(STR['L-21'].tempo, { s: t.eccentricS }));
	if (t.pauseS > 0) parts.push(fmt(STR['L-21'].pause, { s: t.pauseS }));
	return parts.length ? parts.join(' · ') : null;
}

/** What to pick up for the next exercise (L-14): "1 haltère · banc". */
export function equipmentToTake(exercise: Exercise | undefined): string {
	if (!exercise) return '';
	const out: string[] = [];
	switch (exercise.loadKind) {
		case 'dumbbell_pair':
			out.push('2 haltères');
			break;
		case 'dumbbell_single':
			out.push('1 haltère');
			break;
		case 'kettlebell':
			out.push('1 kettlebell');
			break;
		case 'barbell':
			out.push('barre');
			break;
		case 'band':
			out.push('élastique');
			break;
	}
	for (const r of exercise.requires) {
		if (r === 'bench') out.push('banc');
		else if (r === 'pullup_bar') out.push('barre de traction');
		else if (r === 'mat') out.push('tapis');
	}
	return out.length ? out.join(' · ') : 'rien';
}

export interface PlanRow {
	blockId: string;
	name: string;
	detail: string;
	status: 'done' | 'current' | 'todo' | 'skipped';
	/** Can be moved up in the order ("Y aller"). */
	canGo: boolean;
	/** Sets already logged on this block. */
	setCount: number;
}

export interface PlanGroups {
	done: PlanRow[];
	current: PlanRow[];
	todo: PlanRow[];
	skipped: PlanRow[];
}

/** An open exercise is one row, however many one-set blocks it is made of. */
function joinOpenBlocks(blocks: BlockState[], current: string | undefined): BlockState[] {
	const out: BlockState[] = [];
	const at = new Map<string, number>();
	for (const b of blocks) {
		const base = b.block.blockId.split('+')[0];
		const i = isOpenBlock(b.block.blockId) ? at.get(base) : undefined;
		if (i === undefined) {
			at.set(base, out.length);
			out.push(b);
			continue;
		}
		const prev = out[i];
		const sets = [...prev.sets, ...b.sets];
		const pending = b.block.blockId === current;
		out[i] = {
			block: {
				...(pending ? b.block : prev.block),
				sets: [
					...prev.block.sets.slice(0, prev.sets.length),
					...(pending ? b.block.sets : b.block.sets.slice(0, b.sets.length))
				]
			},
			sets,
			// an open exercise left after some sets is done, not skipped
			skipped: b.skipped && sets.length === 0,
			swappedFrom: prev.swappedFrom
		};
	}
	return out.map((b) =>
		isOpenBlock(b.block.blockId) && b.sets.length > 0 && b.block.blockId !== current && b.skipped
			? { ...b, skipped: false }
			: b
	);
}

/** N-06: Faits · En cours · À venir · Passés. */
export function planGroups(session: SessionState, equipment: Equipment): PlanGroups {
	const g: PlanGroups = { done: [], current: [], todo: [], skipped: [] };
	const cur = session.position?.blockId;
	for (const b of joinOpenBlocks(visibleBlocks(session), cur)) {
		const total = b.block.sets.length;
		const name = exerciseName(b.block.exerciseId);
		const base = { blockId: b.block.blockId, name, setCount: b.sets.length };
		if (b.skipped) {
			g.skipped.push({ ...base, status: 'skipped', detail: '', canGo: false });
		} else if (b.sets.length >= total) {
			const detail = `${b.sets.length} séries · ${b.sets
				.map((s) =>
					formatResult(s.result, equipment)
						.replace(/^.*\s[×·]\s/, '')
						.replace(/ reps$/, '')
				)
				.join(', ')}`;
			g.done.push({ ...base, status: 'done', detail, canGo: false });
		} else if (b.block.blockId === cur) {
			const set = b.block.sets[b.sets.length];
			g.current.push({
				...base,
				status: 'current',
				detail: `Série ${b.sets.length + 1}${isOpenBlock(b.block.blockId) ? '' : `/${total}`} · ${formatResult({ mode: set.mode, load: set.load, reps: set.plannedReps ?? set.repsMax, holdS: set.holdS }, equipment)}`,
				canGo: false
			});
		} else {
			const set = b.block.sets[0];
			const range =
				set.mode === 'isometric'
					? `${formatNumber(set.holdS ?? 0)}${NBSP}s`
					: set.repsMin !== null && set.repsMax !== null && set.repsMin !== set.repsMax
						? `${set.repsMin}–${set.repsMax}`
						: `${set.plannedReps ?? set.repsMax ?? '?'}`;
			g.todo.push({
				...base,
				status: 'todo',
				detail: fmtScheme(total, range),
				canGo: true
			});
		}
	}
	return g;
}

export interface Kpis {
	durationMin: number;
	sets: number;
	records: number;
	/** Null when fewer than half of the exercises carry a load (E09-02). */
	volumeKg: number | null;
}

/** Volume only when more than half of the exercises done are loaded. */
export function showVolume(sets: readonly EffectiveSet[]): boolean {
	const ids = [...new Set(sets.map((s) => s.exerciseId))];
	if (ids.length === 0) return false;
	const loaded = ids.filter((id) =>
		sets.some(
			(s) => s.exerciseId === id && s.result.load.kind !== 'none' && s.result.mode !== 'isometric'
		)
	).length;
	return loaded * 2 > ids.length;
}

export interface RecordInfo {
	exerciseId: string;
	name: string;
	/** "15 reps", "24 kg × 12", "60 s" */
	text: string;
	/** "avant : 14" */
	before: string;
}

function score(s: EffectiveSet): number {
	const r = s.result;
	if (r.mode === 'isometric') return r.holdS ?? 0;
	const kg =
		r.load.kind === 'implement'
			? r.load.kg
			: r.load.kind === 'barbell'
				? r.load.totalKg
				: r.load.kind === 'added'
					? r.load.kg
					: 0;
	// Heavier always wins; reps break ties at the same load.
	return kg * 1000 + (r.reps ?? 0);
}

/**
 * Exercises where a set of the session beats everything done before. No record without history:
 * the first time is a reference, not a record.
 */
export function findRecords(
	events: readonly HelioEvent[],
	session: SessionState,
	equipment: Equipment
): RecordInfo[] {
	const all = effectiveSets(events);
	const out: RecordInfo[] = [];
	for (const id of new Set(session.sets.map((s) => s.exerciseId))) {
		const before = all.filter((s) => s.sessionId !== session.sessionId && s.exerciseId === id);
		if (before.length === 0) continue;
		const prev = before.reduce((a, b) => (score(b) > score(a) ? b : a));
		const best = session.sets
			.filter((s) => s.exerciseId === id)
			.reduce((a, b) => (score(b) > score(a) ? b : a));
		if (score(best) <= score(prev)) continue;
		out.push({
			exerciseId: id,
			name: exerciseName(id),
			text: formatResult(best.result, equipment),
			before: `avant${NBSP}: ${formatResult(prev.result, equipment)}`
		});
	}
	return out;
}
