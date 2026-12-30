/* Puts the edits (Plan tab, then the « La séance » sheet) on top of today's coach view. */
import type { Equipment, HelioEvent, Suggestion } from '$lib/domain';
import { preferredDays } from '$lib/settings/change';
import {
	changeInputs,
	mainChange,
	pickNote,
	previewRows,
	weekDayOf,
	type TodayState,
	type TodayView
} from '$lib/today/today';
import { localDate, mergeDayEntries, nextDateOf, readDayEdit } from './day-edit';
import {
	assemblePlan,
	entriesOf,
	hasEdits,
	sessionEntries,
	type Entry,
	type RemovedEntry,
	type SessionEdits
} from './edits';

export type EditedView = TodayView & {
	/** Exercises of the plan, in order, with the key the edits use. */
	entries: Entry[];
	removed: RemovedEntry[];
};

/** The day the proposal is for; null while a session is running. */
export function proposalDate(
	state: TodayState,
	events: readonly HelioEvent[],
	now: number
): string | null {
	if (state.kind === 'interrupted') return null;
	if (state.kind === 'plan') return localDate(now);
	const days = preferredDays(events) ?? [];
	const today = weekDayOf(now);
	const next = [1, 2, 3, 4, 5, 6, 7].map((k) => (today + k) % 7).find((d) => days.includes(d as 0));
	return next === undefined ? null : nextDateOf(next, now, true);
}

export function editView(
	view: TodayView,
	edits: SessionEdits,
	ctx: {
		events: readonly HelioEvent[];
		equipment: Equipment;
		now: number;
		/** Day whose saved Plan edit applies; null = none. */
		date: string | null;
	}
): EditedView {
	const coach = entriesOf(view.plan, view.suggestions);
	const stored = ctx.date ? readDayEdit(ctx.events, ctx.date, view.plan.name, ctx.now) : null;
	// An emptied list proposes nothing: keep the coach's.
	const saved = stored?.length ? stored : null;
	if (!saved && !hasEdits(edits)) return { ...view, entries: coach, removed: [] };

	let base = view.plan;
	let entries = coach;
	if (saved) {
		const merged = mergeDayEntries(saved, coach);
		base = assemblePlan(view.plan, merged);
		entries = merged.map((e, i) => ({ ...e, block: base.blocks[i] }));
	}
	const { kept, removed, all } = sessionEntries(entries, edits);
	const plan = assemblePlan(base, kept);
	const whole = assemblePlan(base, all);
	const out = new Set(removed.map((r) => r.index));
	const rows = previewRows(whole, ctx.equipment).map((r, i) => ({ ...r, removed: out.has(i) }));

	const setIds = new Set(plan.blocks.flatMap((b) => b.sets.map((s) => s.suggestionId)));
	const exercises = new Set(plan.blocks.map((b) => b.exerciseId));
	const known = new Map<string, Suggestion>(view.suggestions.map((s) => [s.id, s]));
	for (const e of kept) if (e.suggestion) known.set(e.suggestion.id, e.suggestion);
	const suggestions = [...known.values()].filter(
		(s) => setIds.has(s.id) || (s.exerciseId !== null && exercises.has(s.exerciseId))
	);

	return {
		...view,
		plan,
		rows,
		suggestions,
		note: pickNote(suggestions),
		change: mainChange(changeInputs(plan, ctx.events)),
		entries: kept.map((e, i) => ({ ...e, block: plan.blocks[i] })),
		removed
	};
}
