/**
 * Pure view helpers of the session screens (lot V1, vision v4 §5.4 and §6). No DOM.
 * - coachDelta: the coach pill text ("↑2 kg", "+1 rep") from a suggestion and its « avant » value
 *   (the same `previous` that WhySheet shows as « avant : … »);
 * - lastTimeShort: the comparison line under the steppers, "Jeudi : 18 kg × 11";
 * - isRecordSet: whether the set just logged is a new record (stamp of the undo banner).
 */
import { loadValueKg } from '$lib/catalog';
import type { EffectiveSet, LastPerformance, SessionState } from '$lib/db';
import type { Equipment, HelioEvent, Load, PlannedSet, Suggestion } from '$lib/domain';
import { formatNumber } from '$lib/ui/format';
import { formatResult } from '$lib/session/format';
import { findRecords } from '$lib/session/view';

const NBSP = '\u00a0';
const MINUS = '−';
const DAY_MS = 86_400_000;

function isLoad(v: unknown): v is Load {
	return typeof v === 'object' && v !== null && typeof (v as { kind?: unknown }).kind === 'string';
}

/**
 * What the coach changed compared with « avant », as pill text; null when nothing changed, when
 * there is no previous value, or for a field the set screen does not show (sets, tempo, rest…).
 * Loads compare in kg (per dumbbell for a pair); bands only get the arrow (their kg is approximate).
 */
export function coachDelta(
	s: Pick<Suggestion, 'field' | 'value' | 'previous'> | null | undefined,
	equipment: Equipment
): string | null {
	if (!s || s.previous === null || s.previous === undefined) return null;
	if (s.field === 'load') {
		if (!isLoad(s.value) || !isLoad(s.previous)) return null;
		const d =
			Math.round((loadValueKg(equipment, s.value) - loadValueKg(equipment, s.previous)) * 100) /
			100;
		if (d === 0) return null;
		const arrow = d > 0 ? '↑' : '↓';
		if (s.value.kind === 'band' || s.previous.kind === 'band') return arrow;
		return `${arrow}${formatNumber(Math.abs(d))}${NBSP}kg`;
	}
	if (s.field === 'reps' || s.field === 'hold') {
		if (typeof s.value !== 'number' || typeof s.previous !== 'number') return null;
		const d = s.value - s.previous;
		if (d === 0) return null;
		const sign = d > 0 ? '+' : MINUS;
		const n = Math.abs(d);
		const unit = s.field === 'hold' ? 's' : n > 1 ? 'reps' : 'rep';
		return `${sign}${formatNumber(n)}${NBSP}${unit}`;
	}
	return null;
}

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

/**
 * "Jeudi : 18 kg × 11" — the same set of the previous session of this exercise (the last one when
 * it had fewer sets). The weekday within the last 6 days, the date beyond ("2 déc. : …").
 * Null without history.
 */
export function lastTimeShort(
	previous: LastPerformance | null,
	setIndex: number,
	equipment: Equipment,
	now: number
): string | null {
	if (!previous || previous.sets.length === 0) return null;
	const s = previous.sets[Math.min(setIndex, previous.sets.length - 1)];
	const recent = now - previous.endedAt < 6 * DAY_MS;
	const day = (recent ? WEEKDAY : DATE).format(previous.endedAt);
	const when = day.charAt(0).toUpperCase() + day.slice(1);
	return `${when}${NBSP}: ${formatResult(s.result, equipment).replace(/ /g, NBSP)}`;
}

/**
 * True when `last` (the set just logged) makes its exercise a record of this session that it was
 * not before this set: the first record of the exercise, or a better one. Same rule as the bilan
 * (findRecords): no record without history.
 */
export function isRecordSet(
	events: readonly HelioEvent[],
	session: SessionState,
	last: EffectiveSet | null,
	equipment: Equipment
): boolean {
	if (!last || session.sets.at(-1)?.eventId !== last.eventId) return false;
	const id = last.exerciseId;
	const now = findRecords(events, session, equipment).find((r) => r.exerciseId === id);
	if (!now || now.text !== formatResult(last.result, equipment)) return false;
	const before = findRecords(
		events,
		{ ...session, sets: session.sets.slice(0, -1) },
		equipment
	).find((r) => r.exerciseId === id);
	return !before || before.text !== now.text;
}

/**
 * Pill of the « Ensuite » line during a rest: what the coach changed in the next set during the
 * session (an `adjustAfterSet` correction, e.g. "↓2 kg"), comparing the set as originally planned
 * with the set as adjusted (load first, then reps). A planned scheme (10 then 9 reps) is no change.
 */
export function nextChange(
	planned: Pick<PlannedSet, 'load' | 'plannedReps'> | undefined,
	adjusted: Pick<PlannedSet, 'load' | 'plannedReps'>,
	equipment: Equipment
): string | null {
	if (!planned) return null;
	return (
		coachDelta({ field: 'load', value: adjusted.load, previous: planned.load }, equipment) ??
		coachDelta(
			{ field: 'reps', value: adjusted.plannedReps, previous: planned.plannedReps },
			equipment
		)
	);
}
