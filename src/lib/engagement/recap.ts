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
	/** One short sentence each, never a reproach. */
	adjustments: string[];
	/** The card as one line: "3 séances · 1 record (tractions, 9 reps) · …". */
	summary: string;
}

export const RECAP_TITLE = 'Ta semaine dernière';

function valueOf(r: SetResult, equipment: Equipment): string {
	if (r.mode === 'isometric') return `${formatNumber(r.holdS ?? 0)}${NBSP}s`;
	const kg = loadValueKg(equipment, r.load);
	if (kg > 0) return `${formatNumber(kg)}${NBSP}kg`;
	return `${r.reps ?? 0}${NBSP}reps`;
}

function adjustmentOf(reasonKey: string, rung: string | null, name: string): string | null {
	if (/^load\.(up|big_step)/.test(reasonKey)) return `Charge montée : ${name}.`;
	if (/^load\.(down|after_failure|step_halved)/.test(reasonKey)) return `Charge allégée : ${name}.`;
	if (rung === 'variant' || reasonKey.endsWith('.variant')) return `Nouvelle variante : ${name}.`;
	if (rung === 'tempo') return `Descente ralentie : ${name}.`;
	if (rung === 'pause') return `Pause ajoutée : ${name}.`;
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

	const adjustments: string[] = [];
	const seen = new Set<string>();
	for (const e of events) {
		if (e.type !== 'SuggestionShown' || e.at < from || e.at >= thisWeek) continue;
		const s = e.payload.suggestion;
		if (!s.exerciseId || seen.has(s.exerciseId) || s.previous === s.value) continue;
		const name = exerciseById(s.exerciseId)?.name ?? s.exerciseId;
		const text = adjustmentOf(s.reasonKey, s.rung, name);
		if (!text) continue;
		seen.add(s.exerciseId);
		adjustments.push(text);
	}
	if (
		events.some(
			(e) =>
				e.type === 'DeloadDecision' &&
				e.payload.decision === 'accepted' &&
				weekStart(e.payload.weekStart) === from
		)
	)
		adjustments.unshift('Semaine d’allègement : volume réduit.');

	const parts = [`${sessions}${NBSP}${sessions > 1 ? 'séances' : 'séance'}`];
	if (records.length > 0) {
		const r = records[0];
		const more = records.length > 1 ? ` +${records.length - 1}` : '';
		parts.push(
			`${records.length}${NBSP}${records.length > 1 ? 'records' : 'record'} (${r.name}, ${r.value}${more})`
		);
	}
	for (const a of adjustments.slice(0, 2)) parts.push(a.replace(/\.$/, ''));
	return {
		title: RECAP_TITLE,
		sessions,
		records,
		adjustments: adjustments.slice(0, 2),
		summary: `${parts.join(' · ')}.`
	};
}
