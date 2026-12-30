import { exerciseById } from '$lib/catalog';
import type { HelioEvent } from '$lib/domain';

export const MIN_RESOLVED = 3;

export interface CoachTrust {
	accepted: number;
	modified: number;
	refused: number;
	total: number;
	/** Share of suggestions kept as they were, 0..100; null below the minimum. */
	keptPct: number | null;
	mostChanged: { exerciseId: string; name: string; count: number } | null;
	/** Cumulative share of kept suggestions, for the mini-curve. */
	running: number[];
	/** Last resolved suggestions, most recent first (at most 5). */
	recent: TrustItem[];
	answer: string;
}

export interface TrustItem {
	id: string;
	at: number;
	outcome: 'accepted' | 'modified' | 'refused';
	name: string | null;
	reason: string | null;
}

/** What happened to the suggestions shown: kept, modified, refused (SuggestionShown / SuggestionResolved). */
export function coachTrust(events: readonly HelioEvent[], since = -Infinity): CoachTrust {
	const exOf = new Map<string, string | null>();
	const reasonOf = new Map<string, string>();
	const resolved = new Map<string, { at: number; outcome: 'accepted' | 'modified' | 'refused' }>();
	for (const e of events) {
		if (e.type === 'SuggestionShown') {
			exOf.set(e.payload.suggestion.id, e.payload.suggestion.exerciseId);
			if (typeof e.payload.suggestion.reason === 'string')
				reasonOf.set(e.payload.suggestion.id, e.payload.suggestion.reason);
		} else if (e.type === 'SuggestionResolved' && e.at >= since)
			resolved.set(e.payload.suggestionId, { at: e.at, outcome: e.payload.outcome });
	}
	const list = [...resolved].sort((a, b) => a[1].at - b[1].at);
	const n = { accepted: 0, modified: 0, refused: 0 };
	const changed = new Map<string, number>();
	const running: number[] = [];
	for (const [id, r] of list) {
		n[r.outcome]++;
		const ex = exOf.get(id);
		if (r.outcome !== 'accepted' && ex) changed.set(ex, (changed.get(ex) ?? 0) + 1);
		running.push((100 * n.accepted) / (n.accepted + n.modified + n.refused));
	}
	const total = n.accepted + n.modified + n.refused;
	let top: CoachTrust['mostChanged'] = null;
	for (const [exerciseId, count] of changed)
		if (!top || count > top.count)
			top = { exerciseId, name: exerciseById(exerciseId)?.name ?? exerciseId, count };
	const keptPct = total >= MIN_RESOLVED ? Math.round((100 * n.accepted) / total) : null;
	const missing = Math.max(1, MIN_RESOLVED - total);
	let answer = `Encore ${missing}\u00a0${missing > 1 ? 'suggestions' : 'suggestion'} à garder ou corriger pour répondre.`;
	if (keptPct !== null) {
		answer = `${keptPct}\u00a0% de ses suggestions gardées telles quelles.`;
		if (top && top.count >= 2) answer += ` Le plus souvent corrigé\u00a0: ${top.name}.`;
	}
	const recent: TrustItem[] = list
		.slice(-5)
		.reverse()
		.map(([id, r]) => {
			const ex = exOf.get(id);
			return {
				id,
				at: r.at,
				outcome: r.outcome,
				name: ex ? (exerciseById(ex)?.name ?? ex) : null,
				reason: reasonOf.get(id) ?? null
			};
		});
	return { ...n, total, keptPct, mostChanged: top, running, recent, answer };
}
