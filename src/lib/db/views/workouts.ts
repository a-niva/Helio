import type { ExerciseBlock, HelioEvent } from '$lib/domain';
import { effectiveSets } from './sets';

/** Everything done within this long after the first set belongs to the same session. */
export const WORKOUT_WINDOW_MS = 3 * 60 * 60 * 1000;
/** A longer gap is a break: it is neither rest nor training time. */
export const BREAK_MS = 10 * 60 * 1000;
/** Ids of the closing events added at read time (never stored). */
export const AUTO_PREFIX = 'auto-';

/** Training time over a list of instants (start, sets, end): breaks count for 10 minutes. */
export function activeMs(times: readonly number[]): number {
	let total = 0;
	for (let i = 1; i < times.length; i++)
		total += Math.min(BREAK_MS, Math.max(0, times[i] - times[i - 1]));
	return total;
}

interface Member {
	id: string;
	start: Extract<HelioEvent, { type: 'SessionStarted' }>;
	firstSetAt: number | null;
}

function sessionIdOf(e: HelioEvent): string | null {
	const id = (e.payload as { sessionId?: unknown }).sessionId;
	return typeof id === 'string' ? id : null;
}

/** Sessions of a same slot, keyed by the first one; a lone session is its own slot. */
function slots(events: readonly HelioEvent[]): Member[][] {
	const byId = new Map<string, Member>();
	for (const e of events)
		if (e.type === 'SessionStarted' && !byId.has(e.payload.sessionId))
			byId.set(e.payload.sessionId, { id: e.payload.sessionId, start: e, firstSetAt: null });
	for (const s of effectiveSets(events)) {
		const m = byId.get(s.sessionId);
		if (m && (m.firstSetAt === null || s.at < m.firstSetAt)) m.firstSetAt = s.at;
	}
	const time = (m: Member) => m.firstSetAt ?? m.start.at;
	const out: Member[][] = [];
	let anchor: number | null = null;
	for (const m of [...byId.values()].sort((a, b) => time(a) - time(b))) {
		const open = out.at(-1);
		if (open && anchor !== null && time(m) - anchor < WORKOUT_WINDOW_MS) {
			open.push(m);
			continue;
		}
		out.push([m]);
		// only a set opens a slot: an empty session never pulls later ones into itself
		anchor = m.firstSetAt;
	}
	return out;
}

/**
 * Read-time view of the journal where a session is a 3 h slot. Sessions of a slot take the id of
 * the first one; a slot past its window is closed. The stored journal is never touched.
 */
export function groupWorkouts(events: readonly HelioEvent[], now: number): HelioEvent[] {
	const groups = slots(events);
	/** Original session id of a member other than the first → id of its slot. */
	const alias = new Map<string, string>();
	const headOf = new Map<string, Member[]>();
	for (const g of groups) {
		headOf.set(g[0].id, g);
		for (const m of g.slice(1)) alias.set(m.id, g[0].id);
	}

	// Last thing done in each slot: an end written before it no longer closes the slot.
	const lastWork = new Map<string, number>();
	const lastSetAt = new Map<string, number>();
	events.forEach((e, i) => {
		const raw = sessionIdOf(e);
		if (!raw) return;
		const id = alias.get(raw) ?? raw;
		if (e.type === 'SessionStarted' || e.type === 'BlockAdded' || e.type === 'SetLogged')
			lastWork.set(id, i);
		if (e.type === 'SetLogged') lastSetAt.set(id, e.at);
	});
	const setIds = new Set(effectiveSets(events).map((s) => alias.get(s.sessionId) ?? s.sessionId));

	const rename = (member: string, blockId: string) =>
		alias.has(member) && !blockId.includes('~') ? `${member}~${blockId}` : blockId;

	/** Blocks of earlier members, with the sets they still miss. */
	const pending = new Map<string, Map<string, number>>();
	const track = (slot: string, block: ExerciseBlock) => {
		let m = pending.get(slot);
		if (!m) pending.set(slot, (m = new Map()));
		m.set(block.blockId, block.sets.length);
	};

	const out: HelioEvent[] = [];
	const closed = new Set<string>();
	events.forEach((e, i) => {
		const raw = sessionIdOf(e);
		if (!raw) {
			out.push(e);
			return;
		}
		const slot = alias.get(raw) ?? raw;
		const merged = (headOf.get(slot)?.length ?? 1) > 1;
		const late = i < (lastWork.get(slot) ?? -1);

		if (e.type === 'SessionEnded' || e.type === 'SessionAbandoned') {
			if (merged && late) return;
			closed.add(slot);
			// abandoning the last exercise of a slot does not erase the ones before
			if (merged && e.type === 'SessionAbandoned' && setIds.has(slot))
				out.push({
					...e,
					type: 'SessionEnded',
					payload: { sessionId: slot, feeling: null }
				} as HelioEvent);
			else out.push({ ...e, payload: { ...e.payload, sessionId: slot } } as HelioEvent);
			return;
		}

		if (e.type === 'SessionStarted') {
			const members = headOf.get(slot)!;
			const plannedMember = members.find((m) => m.start.payload.plan.blocks.length > 0);
			const headFree = members[0].start.payload.plan.blocks.length === 0;
			if (raw === slot) {
				const own = e.payload.plan.blocks.length > 0;
				const from = own || !plannedMember ? members[0] : plannedMember;
				const plan = from.start.payload.plan;
				const blocks = plan.blocks.map((b) => ({ ...b, blockId: rename(from.id, b.blockId) }));
				// borrowed blocks can only be left over once their own session has started
				if (from === members[0]) for (const b of blocks) track(slot, b);
				out.push(
					merged
						? { ...e, payload: { ...e.payload, plan: { ...plan, sessionId: slot, blocks } } }
						: e
				);
				return;
			}
			// what was left of the previous exercises is set aside, not resumed
			for (const [blockId, missing] of pending.get(slot) ?? [])
				if (missing > 0)
					out.push({
						id: `${AUTO_PREFIX}${raw}-${blockId}`,
						at: e.at,
						v: e.v,
						type: 'ExerciseSkipped',
						payload: { sessionId: slot, blockId, reason: null }
					} as HelioEvent);
			pending.delete(slot);
			// its planned blocks already stand in the head plan when the head was free
			if (headFree && plannedMember?.id === raw) {
				for (const b of e.payload.plan.blocks)
					track(slot, { ...b, blockId: rename(raw, b.blockId) });
				return;
			}
			e.payload.plan.blocks.forEach((b, k) => {
				const block = { ...b, blockId: rename(raw, b.blockId) };
				track(slot, block);
				out.push({
					id: `${e.id}-${k}`,
					at: e.at,
					v: e.v,
					type: 'BlockAdded',
					payload: { sessionId: slot, block, afterBlockId: null }
				} as HelioEvent);
			});
			return;
		}

		if (!alias.has(raw)) {
			if (e.type === 'BlockAdded') track(slot, e.payload.block);
			if (e.type === 'SetLogged') {
				const m = pending.get(slot);
				const left = m?.get(e.payload.blockId);
				if (left) m!.set(e.payload.blockId, left - 1);
			}
			out.push(e);
			return;
		}

		const p: Record<string, unknown> = { ...e.payload, sessionId: slot };
		if (typeof p.blockId === 'string') p.blockId = rename(raw, p.blockId);
		if (typeof p.afterBlockId === 'string') p.afterBlockId = rename(raw, p.afterBlockId);
		if (e.type === 'BlockAdded') {
			const block = { ...e.payload.block, blockId: rename(raw, e.payload.block.blockId) };
			p.block = block;
			track(slot, block);
		}
		if (e.type === 'SetLogged') {
			const m = pending.get(slot);
			const left = m?.get(p.blockId as string);
			if (left) m!.set(p.blockId as string, left - 1);
		}
		out.push({ ...e, payload: p } as HelioEvent);
	});

	// Close what is past its window.
	for (const g of groups) {
		const head = g[0];
		if (closed.has(head.id)) continue;
		const anchor = head.firstSetAt ?? g.at(-1)!.start.at;
		if (now - anchor < WORKOUT_WINDOW_MS) continue;
		const worked = setIds.has(head.id);
		out.push({
			id: `${AUTO_PREFIX}${head.id}`,
			at: lastSetAt.get(head.id) ?? head.start.at,
			v: head.start.v,
			type: worked ? 'SessionEnded' : 'SessionAbandoned',
			payload: worked ? { sessionId: head.id, feeling: null } : { sessionId: head.id }
		} as HelioEvent);
	}
	return out;
}
