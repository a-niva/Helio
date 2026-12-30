import { exerciseById, loadValueKg } from '$lib/catalog';
import type { EffectiveSet } from '$lib/db';
import type { Equipment, HelioEvent, SetResult } from '$lib/domain';
import { addWeeks, weekStart } from '$lib/progress/dates';
import { findRecords } from '$lib/progress/records';
import { formatNumber } from '$lib/ui/format';
import { sessionsPerWeek } from './rhythm';

const NBSP = ' ';

export interface RecapRecord {
	exerciseId: string;
	name: string;
	/** With its unit: "9 reps", "20 kg", "45 s". */
	value: string;
}

/** What S02 shows on Monday (L14-01). */
export interface WeeklyRecap {
	title: string;
	sessions: number;
	records: RecapRecord[];
	/** What the coach changed, never a reproach: each label once, its exercises below. */
	adjustments: { label: string; names: string[] }[];
	/** First line of the card: "3 séances · 12 records, dont Tractions à 9 reps". */
	summary: string;
}

export const RECAP_TITLE = 'Ta semaine dernière';

function valueOf(r: SetResult, equipment: Equipment): string {
	if (r.mode === 'isometric') return `${formatNumber(r.holdS ?? 0)}${NBSP}s`;
	const kg = loadValueKg(equipment, r.load);
	if (kg > 0) return `${formatNumber(kg)}${NBSP}kg`;
	return `${r.reps ?? 0}${NBSP}reps`;
}

const MAX_ADJUSTED = 2;

function adjustmentOf(reasonKey: string, rung: string | null): string | null {
	if (/^load\.(up|big_step)/.test(reasonKey)) return 'Charge montée';
	if (/^load\.(down|after_failure|step_halved)/.test(reasonKey)) return 'Charge allégée';
	if (rung === 'variant' || reasonKey.endsWith('.variant')) return 'Nouvelle variante';
	if (rung === 'tempo') return 'Descente ralentie';
	if (rung === 'pause') return 'Pause ajoutée';
	return null;
}

/**
 * Card of the Monday: the week before `now`. Null unless `now` is a Monday and that week had a
 * session (an empty week gets no card, so no reproach).
 */
export function weeklyRecap(
	sets: readonly EffectiveSet[],
	events: readonly HelioEvent[],
	equipment: Equipment,
	now: number
): WeeklyRecap | null {
	const thisWeek = weekStart(now);
	if (new Date(now).getDay() !== 1) return null;
	const from = addWeeks(thisWeek, -1);
	const sessions = sessionsPerWeek(sets, events).get(from) ?? 0;
	if (sessions === 0) return null;

	const byId = new Map(sets.map((s) => [s.eventId, s]));
	const records: RecapRecord[] = findRecords(sets, equipment)
		.filter((r) => r.at >= from && r.at < thisWeek)
		.map((r) => {
			const set = byId.get(r.setEventId);
			return {
				exerciseId: r.exerciseId,
				name: exerciseById(r.exerciseId)?.name ?? r.exerciseId,
				value: set ? valueOf(set.result, equipment) : ''
			};
		});

	const changed: { label: string; name: string }[] = [];
	const seen = new Set<string>();
	for (const e of events) {
		if (e.type !== 'SuggestionShown' || e.at < from || e.at >= thisWeek) continue;
		const s = e.payload.suggestion;
		if (!s.exerciseId || seen.has(s.exerciseId) || s.previous === s.value) continue;
		const name = exerciseById(s.exerciseId)?.name ?? s.exerciseId;
		const label = adjustmentOf(s.reasonKey, s.rung);
		if (!label) continue;
		seen.add(s.exerciseId);
		changed.push({ label, name });
	}
	const deloaded = events.some(
		(e) =>
			e.type === 'DeloadDecision' &&
			e.payload.decision === 'accepted' &&
			weekStart(e.payload.weekStart) === from
	);
	const adjustments: WeeklyRecap['adjustments'] = deloaded
		? [{ label: 'Semaine d’allègement, volume réduit', names: [] }]
		: [];
	for (const c of changed.slice(0, MAX_ADJUSTED - adjustments.length)) {
		const group = adjustments.find((a) => a.label === c.label);
		if (group) group.names.push(c.name);
		else adjustments.push({ label: c.label, names: [c.name] });
	}
	let summary = `${sessions}${NBSP}${sessions > 1 ? 'séances' : 'séance'}`;
	if (records.length > 0) {
		const r = records[0];
		const what = `${r.name} à ${r.value}`;
		summary +=
			records.length > 1
				? ` · ${records.length}${NBSP}records, dont ${what}`
				: ` · 1${NBSP}record, ${what}`;
	}
	return { title: RECAP_TITLE, sessions, records, adjustments, summary };
}
