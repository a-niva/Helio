import type { ExerciseBlock, HelioEvent, SessionPlan } from '$lib/domain';
import { effectiveSets, type EffectiveSet } from './sets';

export type SessionStatus = 'running' | 'ended' | 'abandoned';

export interface BlockState {
	block: ExerciseBlock;
	sets: EffectiveSet[];
	skipped: boolean;
	/** Original exercise id if the block was swapped. */
	swappedFrom: string | null;
}

export interface RestInfo {
	afterSetEventId: string;
	plannedS: number;
	actualS: number;
	skipped: boolean;
	at: number;
}

export interface SessionState {
	sessionId: string;
	status: SessionStatus;
	/** Free session (Séance libre): started with an empty plan, exercises picked one by one. */
	free: boolean;
	startedAt: number;
	endedAt: number | null;
	/** Plan with swaps and added blocks applied; skipped blocks stay (see `blocks[].skipped`). */
	plan: SessionPlan;
	blocks: BlockState[];
	sets: EffectiveSet[];
	/** First non-skipped block with sets left; null when everything is done. */
	position: { blockId: string; blockIndex: number; setIndex: number } | null;
	lastRest: RestInfo | null;
}

export function sessionState(
	events: readonly HelioEvent[],
	sessionId: string
): SessionState | null {
	let start: Extract<HelioEvent, { type: 'SessionStarted' }> | null = null;
	let status: SessionStatus = 'running';
	let endedAt: number | null = null;
	let lastRest: RestInfo | null = null;
	let blocks: ExerciseBlock[] = [];
	const skipped = new Set<string>();
	const swappedFrom = new Map<string, string>();

	for (const e of events) {
		switch (e.type) {
			case 'SessionStarted':
				if (e.payload.sessionId === sessionId && !start) {
					start = e;
					blocks = e.payload.plan.blocks.map((b) => ({ ...b }));
				}
				break;
			case 'SessionEnded':
				if (e.payload.sessionId === sessionId && start) {
					status = 'ended';
					endedAt = e.at;
				}
				break;
			case 'SessionAbandoned':
				if (e.payload.sessionId === sessionId && start) {
					status = 'abandoned';
					endedAt = e.at;
				}
				break;
			case 'ExerciseSwapped':
				if (e.payload.sessionId === sessionId) {
					const b = blocks.find((x) => x.blockId === e.payload.blockId);
					if (b) {
						if (!swappedFrom.has(b.blockId)) swappedFrom.set(b.blockId, b.exerciseId);
						b.exerciseId = e.payload.toId;
					}
				}
				break;
			case 'ExerciseSkipped':
				if (e.payload.sessionId === sessionId) skipped.add(e.payload.blockId);
				break;
			case 'BlockAdded':
				if (e.payload.sessionId === sessionId) {
					const at = e.payload.afterBlockId
						? blocks.findIndex((x) => x.blockId === e.payload.afterBlockId)
						: -1;
					const idx = e.payload.afterBlockId && at >= 0 ? at + 1 : blocks.length;
					blocks.splice(idx, 0, { ...e.payload.block });
				}
				break;
			case 'RestEnded':
				if (e.payload.sessionId === sessionId)
					lastRest = {
						afterSetEventId: e.payload.afterSetEventId,
						plannedS: e.payload.plannedS,
						actualS: e.payload.actualS,
						skipped: e.payload.skipped,
						at: e.at
					};
				break;
		}
	}
	if (!start) return null;

	const sets = effectiveSets(events).filter((s) => s.sessionId === sessionId);
	const blockStates: BlockState[] = blocks.map((block) => ({
		block,
		sets: sets.filter((s) => s.blockId === block.blockId),
		skipped: skipped.has(block.blockId),
		swappedFrom: swappedFrom.get(block.blockId) ?? null
	}));

	let position: SessionState['position'] = null;
	for (const [blockIndex, b] of blockStates.entries()) {
		if (b.skipped || b.sets.length >= b.block.sets.length) continue;
		position = { blockId: b.block.blockId, blockIndex, setIndex: b.sets.length };
		break;
	}

	return {
		sessionId,
		status,
		free: start.payload.plan.blocks.length === 0,
		startedAt: start.at,
		endedAt,
		plan: { ...start.payload.plan, blocks },
		blocks: blockStates,
		sets,
		position,
		lastRest
	};
}

/** Running session (started, neither ended nor abandoned); the latest one if several. */
export function currentSession(events: readonly HelioEvent[]): SessionState | null {
	const closed = new Set<string>();
	for (const e of events)
		if (e.type === 'SessionEnded' || e.type === 'SessionAbandoned') closed.add(e.payload.sessionId);
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type === 'SessionStarted' && !closed.has(e.payload.sessionId))
			return sessionState(events, e.payload.sessionId);
	}
	return null;
}

export interface LastPerformance {
	sessionId: string;
	endedAt: number;
	sets: EffectiveSet[];
}

/** Sets of the most recently ended session that contains the exercise. */
export function lastPerformance(
	events: readonly HelioEvent[],
	exerciseId: string
): LastPerformance | null {
	const all = effectiveSets(events);
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.type !== 'SessionEnded') continue;
		const sets = all.filter(
			(s) => s.sessionId === e.payload.sessionId && s.exerciseId === exerciseId
		);
		if (sets.length > 0) return { sessionId: e.payload.sessionId, endedAt: e.at, sets };
	}
	return null;
}
