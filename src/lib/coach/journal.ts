import type {
	BodyZone,
	ExerciseBlock,
	HelioEvent,
	PlannedSet,
	Profile,
	ProgressionRung,
	Readiness,
	SessionFeeling,
	SetChannel,
	SetResult,
	Suggestion,
	SwapReason
} from '../domain';

/** A logged set after applying corrections and undos. */
export interface EffSet {
	eventId: string;
	at: number;
	sessionId: string;
	blockId: string;
	exerciseId: string;
	setIndex: number;
	result: SetResult;
	channel: SetChannel;
	/** Reliability weight: a voice-announced total counts half. */
	w: number;
	planned: PlannedSet | null;
}

export interface SessionMeta {
	sessionId: string;
	startedAt: number;
	endedAt: number | null;
	abandoned: boolean;
	feeling: SessionFeeling | null;
	readiness: Readiness | null;
	blocks: Map<string, ExerciseBlock>;
}

export interface ExSession {
	sessionId: string;
	at: number;
	sets: EffSet[];
	rung: ProgressionRung | null;
	feeling: SessionFeeling | null;
	readiness: Readiness | null;
}

export interface Journal {
	sets: EffSet[];
	setById: Map<string, EffSet>;
	sessions: Map<string, SessionMeta>;
	sessionIds: string[];
	profile: Profile;
	cautions: { at: number; zone: BodyZone; exerciseId: string | null }[];
	shown: Map<string, { at: number; suggestion: Suggestion }>;
	resolved: Map<
		string,
		{ at: number; outcome: 'accepted' | 'modified' | 'refused'; value: unknown }
	>;
	overrides: Map<string, boolean>;
	deloads: { at: number; weekStart: number; decision: 'accepted' | 'refused' | 'postponed' }[];
	rests: {
		sessionId: string;
		afterSetEventId: string;
		plannedS: number;
		actualS: number;
		skipped: boolean;
	}[];
	swaps: {
		at: number;
		exerciseId: string;
		toId: string | null;
		reason: SwapReason | null;
		skipped: boolean;
	}[];
	exSessions(exerciseId: string): ExSession[];
	lastActivityAt(): number | null;
}

export const DEFAULT_PROFILE: Profile = {
	goal: 'hypertrophy',
	experience: 'beginner',
	sessionsPerWeek: 3,
	sessionMinutes: 30,
	bodyKg: null
};

export function buildJournal(events: readonly HelioEvent[]): Journal {
	const sets = new Map<string, EffSet>();
	const order: string[] = [];
	const sessions = new Map<string, SessionMeta>();
	const sessionIds: string[] = [];
	const cautions: Journal['cautions'] = [];
	const shown: Journal['shown'] = new Map();
	const resolved: Journal['resolved'] = new Map();
	const overrides = new Map<string, boolean>();
	const deloads: Journal['deloads'] = [];
	const rests: Journal['rests'] = [];
	const swaps: Journal['swaps'] = [];
	/** Skips that only made room for a rewritten copy of the block: not a taste signal. */
	const skips = new Map<string, Journal['swaps'][number]>();
	let profile = DEFAULT_PROFILE;

	for (const ev of events) {
		switch (ev.type) {
			case 'ProfileSet':
				profile = ev.payload.profile;
				break;
			case 'SessionStarted': {
				const p = ev.payload;
				const blocks = new Map(p.plan.blocks.map((b) => [b.blockId, b]));
				if (!sessions.has(p.sessionId)) sessionIds.push(p.sessionId);
				sessions.set(p.sessionId, {
					sessionId: p.sessionId,
					startedAt: ev.at,
					endedAt: null,
					abandoned: false,
					feeling: null,
					readiness: p.readiness,
					blocks
				});
				break;
			}
			case 'SessionEnded': {
				const s = sessions.get(ev.payload.sessionId);
				if (s) {
					s.endedAt = ev.at;
					s.feeling = ev.payload.feeling;
				}
				break;
			}
			case 'SessionAbandoned': {
				const s = sessions.get(ev.payload.sessionId);
				if (s) {
					s.abandoned = true;
					s.endedAt = ev.at;
				}
				break;
			}
			case 'BlockAdded': {
				const s = sessions.get(ev.payload.sessionId);
				if (s) s.blocks.set(ev.payload.block.blockId, ev.payload.block);
				const key = `${ev.payload.sessionId}|${ev.payload.block.blockId.split('+')[0]}`;
				const rewritten = ev.payload.block.blockId.includes('+') && skips.get(key);
				if (rewritten) {
					swaps.splice(swaps.indexOf(rewritten), 1);
					skips.delete(key);
				}
				break;
			}
			case 'ExerciseSwapped': {
				const s = sessions.get(ev.payload.sessionId);
				const b = s?.blocks.get(ev.payload.blockId);
				if (s && b) s.blocks.set(b.blockId, { ...b, exerciseId: ev.payload.toId });
				swaps.push({
					at: ev.at,
					exerciseId: ev.payload.fromId,
					toId: ev.payload.toId,
					reason: ev.payload.reason,
					skipped: false
				});
				break;
			}
			case 'ExerciseSkipped': {
				// leaving an open exercise, or a slot being regrouped, says nothing about taste
				if (ev.id.startsWith('auto-') || /(^|~)x\d+o(\+\d+)?$/.test(ev.payload.blockId)) break;
				const b = sessions.get(ev.payload.sessionId)?.blocks.get(ev.payload.blockId);
				if (b) {
					const skip = {
						at: ev.at,
						exerciseId: b.exerciseId,
						toId: null,
						reason: ev.payload.reason,
						skipped: true
					};
					skips.set(`${ev.payload.sessionId}|${ev.payload.blockId.split('+')[0]}`, skip);
					swaps.push(skip);
				}
				break;
			}
			case 'SetLogged': {
				const p = ev.payload;
				const planned = sessions.get(p.sessionId)?.blocks.get(p.blockId)?.sets[p.setIndex] ?? null;
				sets.set(ev.id, {
					eventId: ev.id,
					at: ev.at,
					sessionId: p.sessionId,
					blockId: p.blockId,
					exerciseId: p.exerciseId,
					setIndex: p.setIndex,
					result: p.result,
					channel: p.channel,
					w: p.channel === 'voice_announced' ? 0.5 : 1,
					planned
				});
				order.push(ev.id);
				break;
			}
			case 'SetCorrected': {
				const s = sets.get(ev.payload.setEventId);
				if (s) {
					s.result = { ...s.result, ...ev.payload.patch };
					if (ev.payload.channel === 'voice_announced') {
						s.channel = 'voice_announced';
						s.w = 0.5;
					}
				}
				break;
			}
			case 'SetUndone':
				sets.delete(ev.payload.setEventId);
				break;
			case 'RestEnded':
				rests.push({
					sessionId: ev.payload.sessionId,
					afterSetEventId: ev.payload.afterSetEventId,
					plannedS: ev.payload.plannedS,
					actualS: ev.payload.actualS,
					skipped: ev.payload.skipped
				});
				break;
			case 'CautionReported':
				cautions.push({ at: ev.at, zone: ev.payload.zone, exerciseId: ev.payload.exerciseId });
				break;
			case 'SuggestionShown':
				shown.set(ev.payload.suggestion.id, { at: ev.at, suggestion: ev.payload.suggestion });
				break;
			case 'SuggestionResolved':
				resolved.set(ev.payload.suggestionId, {
					at: ev.at,
					outcome: ev.payload.outcome,
					value: ev.payload.finalValue
				});
				break;
			case 'CoachOverride':
				overrides.set(ev.payload.exerciseId, ev.payload.locked);
				break;
			case 'DeloadDecision':
				deloads.push({ at: ev.at, weekStart: ev.payload.weekStart, decision: ev.payload.decision });
				break;
			default:
				break;
		}
	}

	const list = order.map((id) => sets.get(id)).filter((s): s is EffSet => !!s);
	const byEx = new Map<string, ExSession[]>();
	for (const s of list) {
		let arr = byEx.get(s.exerciseId);
		if (!arr) byEx.set(s.exerciseId, (arr = []));
		let last = arr[arr.length - 1];
		if (!last || last.sessionId !== s.sessionId) {
			const meta = sessions.get(s.sessionId);
			last = {
				sessionId: s.sessionId,
				at: s.at,
				sets: [],
				rung: meta?.blocks.get(s.blockId)?.rung ?? null,
				feeling: meta?.feeling ?? null,
				readiness: meta?.readiness ?? null
			};
			arr.push(last);
		}
		last.sets.push(s);
	}
	for (const arr of byEx.values())
		for (const es of arr) es.sets.sort((a, b) => a.setIndex - b.setIndex);

	return {
		sets: list,
		setById: sets,
		sessions,
		sessionIds,
		profile,
		cautions,
		shown,
		resolved,
		overrides,
		deloads,
		rests,
		swaps,
		exSessions: (id) => byEx.get(id) ?? [],
		lastActivityAt() {
			let t: number | null = null;
			for (const s of list) if (t === null || s.at > t) t = s.at;
			return t;
		}
	};
}
