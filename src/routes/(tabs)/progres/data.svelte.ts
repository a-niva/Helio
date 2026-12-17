import { effectiveSets } from '$lib/db';
import { deloadWeeks } from '$lib/engagement/rhythm';
import { coachContext, type TodayStore } from '$lib/today';
import {
	balance,
	coachDecisionsByDay,
	coachTrust,
	exerciseOptions,
	exerciseSeries,
	findRecords,
	formatShortDate,
	periodSince,
	periodWeeks,
	regularity,
	recordSessionsOf,
	sessionCountOf,
	seriesChartPoints,
	seriesSince,
	sessionDetails,
	stallRows,
	type Period
} from '$lib/progress';

export const MIN_SESSIONS = 3;
const NBSP = ' ';

const WEEK_STATE = { met: 'au rythme', partial: 'en partie', none: 'pause' } as const;

/** Everything Progrès and its detail views read, for the chosen period and exercise. */
export function progressData(
	store: TodayStore,
	period: () => Period,
	exercise: () => string | null
) {
	const events = $derived(store.events);
	const sets = $derived(effectiveSets(events));
	const sessionCount = $derived(sessionCountOf(sets));
	const records = $derived(findRecords(sets, store.equipment));
	const options = $derived(exerciseOptions(sets));
	const since = $derived(periodSince(period(), store.now));
	const selected = $derived.by(() => {
		const id = exercise();
		return id && options.some((o) => o.id === id) ? id : (options[0]?.id ?? null);
	});

	const fullSeries = $derived.by(() => {
		if (!selected || sessionCount < MIN_SESSIONS) return null;
		// The model does not read the clock: a stable "now" avoids recomputing every minute.
		const ctx = coachContext({
			now: events.at(-1)?.at ?? 0,
			events,
			equipment: store.equipment,
			settings: store.settings
		});
		const exSets = sets.filter((s) => s.exerciseId === selected);
		const series = exerciseSeries(ctx, selected, {
			sets: exSets,
			recordSessions: recordSessionsOf(records, selected),
			maxPoints: Infinity
		});
		return series ? { series, details: sessionDetails(exSets, store.equipment) } : null;
	});
	const series = $derived(fullSeries ? seriesSince(fullSeries.series, since) : null);
	const points = $derived(
		series && fullSeries && selected
			? seriesChartPoints(
					series,
					fullSeries.details,
					coachDecisionsByDay(events, store.equipment, selected)
				)
			: []
	);

	const firstAt = $derived(sets.length ? Math.min(...sets.map((s) => s.at)) : null);
	const bal = $derived(
		balance(
			sets,
			store.now,
			store.profile?.experience ?? 'beginner',
			periodWeeks(period(), store.now, firstAt)
		)
	);
	const goal = $derived(store.settings.engagement.weeklyGoal);
	const reg = $derived(regularity(sets, store.now, goal, events));
	const weeks = $derived.by(() => {
		const cells = reg.cells;
		const p = period();
		const keep = p === 'all' ? cells.length : periodWeeks(p, store.now, firstAt) + 1;
		return cells.slice(-keep);
	});
	const weekColumns = $derived(
		weeks.map((c) => ({
			key: String(c.start),
			value: c.sessions,
			current: c.current,
			deload: c.deload,
			text: `Semaine du ${formatShortDate(c.start)}${NBSP}: ${c.sessions}${NBSP}${
				c.sessions === 1 ? 'séance' : 'séances'
			}, ${c.current ? 'en cours' : WEEK_STATE[c.state]}${c.deload ? ', allègement' : ''}`
		}))
	);
	const weeksDone = $derived(weeks.filter((c) => !c.current || c.state === 'met'));
	const weeksMet = $derived(weeksDone.filter((c) => c.state === 'met').length);
	const stalls = $derived(stallRows(sets, store.equipment, since));
	const trust = $derived(coachTrust(events, since));
	const deloads = $derived([...deloadWeeks(events)].sort((a, b) => a - b));

	return {
		get ready() {
			return store.ready;
		},
		get enough() {
			return store.ready && sessionCount >= MIN_SESSIONS;
		},
		get sets() {
			return sets;
		},
		get since() {
			return since;
		},
		get options() {
			return options;
		},
		get selected() {
			return selected;
		},
		get series() {
			return series;
		},
		get points() {
			return points;
		},
		get bal() {
			return bal;
		},
		get reg() {
			return reg;
		},
		get weekColumns() {
			return weekColumns;
		},
		get weeksMet() {
			return weeksMet;
		},
		get weeksCount() {
			return weeksDone.length;
		},
		get goal() {
			return goal;
		},
		get stalls() {
			return stalls;
		},
		get deloads() {
			return deloads;
		},
		get trust() {
			return trust;
		}
	};
}

export const TRUST_PARTS = (t: { accepted: number; modified: number; refused: number }) => [
	{ key: 'accepted', label: 'Gardées', value: t.accepted, tone: 'bone' as const },
	{ key: 'modified', label: 'Modifiées', value: t.modified, tone: 'coach' as const },
	{ key: 'refused', label: 'Refusées', value: t.refused, tone: 'dust' as const }
];

export const QUESTIONS = {
	progression: 'Est-ce que je progresse ?',
	equilibre: 'Suis-je équilibré ?',
	regularite: 'Suis-je régulier ?',
	coach: 'Le coach a-t-il raison ?'
} as const;
export type QuestionId = keyof typeof QUESTIONS;
