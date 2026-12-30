import { describe, expect, it } from 'vitest';
import type { HelioEvent, SessionPlan } from '$lib/domain';
import { DEFAULT_SETTINGS, MUSCLES } from '$lib/domain';
import type { Muscle } from '$lib/domain';
import { journal } from '../helpers/journal';
import { defaultAnswers, draftToEquipment, onboardingEvents, toProfile } from '$lib/settings';
import {
	applyEdits,
	blockScheme,
	blockValue,
	buildToday,
	dateLabel,
	mainChange,
	tiredLine,
	type ChangeInput,
	parseChecks,
	readyWhen,
	startEvents,
	weekCells,
	type TodayInput,
	type TodayView
} from '$lib/today';

// Monday 14 Dec 2026, 18:00 local time (Monday is a preferred day of the default answers).
const MONDAY = new Date(2026, 11, 14, 18, 0).getTime();
const TUESDAY = MONDAY + 86_400_000;

function setup(at = MONDAY) {
	const a = defaultAnswers();
	a.equipment.dumbbells.on = true;
	a.equipment.bench.on = true;
	a.equipment.pullupBar = true;
	const events = onboardingEvents(a).map(
		(e, i) => ({ ...e, id: `e${i}`, at: at - 100_000 + i, v: 1 }) as HelioEvent
	);
	const input: TodayInput = {
		now: at,
		events,
		equipment: draftToEquipment(a.equipment),
		settings: DEFAULT_SETTINGS,
		profile: { ...toProfile(a), sessionMinutes: 45 },
		readiness: null
	};
	return { a, input };
}

const stamp = (e: object, i: number, at: number) => ({ ...e, id: `x${i}`, at, v: 1 }) as HelioEvent;

describe('Aujourd’hui (S02)', () => {
	it('lists every block with a unit on each value (E02-01)', () => {
		const v = buildToday(setup().input);
		expect(v.state.kind).toBe('plan');
		expect(v.rows.length).toBeGreaterThan(0);
		for (const r of v.rows) expect(r.value, r.name).toMatch(/(kg|s|élastique.*|× \d+|×\u00a0\d+)$/);
		for (const r of v.rows) {
			expect(r.muscle.length).toBeGreaterThan(0);
			expect(r.muscleIndex).toBeGreaterThanOrEqual(1);
			expect(r.muscleIndex).toBeLessThanOrEqual(8);
		}
	});

	it('flags coach values and keeps their suggestions', () => {
		const v = buildToday(setup().input);
		const coach = v.rows.filter((r) => r.coach);
		expect(coach.length).toBeGreaterThan(0);
		const ids = new Set(v.suggestions.map((s) => s.id));
		for (const r of coach) expect(ids.has(r.suggestionId as string)).toBe(true);
		expect(startEvents(v)).toHaveLength(v.suggestions.length);
		expect(startEvents(v).every((e) => e.type === 'SuggestionShown')).toBe(true);
	});

	it('fits the time available: 45 then 30 min (± 3)', () => {
		const { input } = setup();
		const v45 = buildToday({ ...input, availableMin: 45 });
		const v30 = buildToday({ ...input, availableMin: 30 });
		expect(Math.abs(v30.plan.estimatedMin - 30)).toBeLessThanOrEqual(3);
		const sets = (p: SessionPlan) => p.blocks.reduce((a, b) => a + b.sets.length, 0);
		expect(sets(v30.plan)).toBeLessThan(sets(v45.plan));
	});

	it('« Fatigué » lightens the session', () => {
		const { input } = setup();
		const normal = buildToday({ ...input, readiness: 'normal' });
		const tired = buildToday({ ...input, readiness: 'tired' });
		const sets = (p: SessionPlan) => p.blocks.reduce((a, b) => a + b.sets.length, 0);
		expect(sets(tired.plan)).toBeLessThanOrEqual(sets(normal.plan));
		expect(tired.plan.blocks[0].sets[0].rirTarget ?? 0).toBeGreaterThanOrEqual(
			normal.plan.blocks[0].sets[0].rirTarget ?? 0
		);
	});

	it('is a rest day outside the preferred days, unless « M’entraîner quand même »', () => {
		const { input } = setup(TUESDAY);
		const v = buildToday(input);
		expect(v.state.kind).toBe('rest');
		if (v.state.kind === 'rest') expect(v.state.text).toContain('Prochaine séance demain');
		expect(buildToday({ ...input, trainAnyway: true }).state.kind).toBe('plan');
	});

	it('offers to resume an interrupted session (L-25)', () => {
		const { input } = setup();
		const plan = buildToday(input).plan;
		const events = [
			...input.events,
			stamp(
				{ type: 'SessionStarted', payload: { sessionId: plan.sessionId, plan, readiness: null } },
				1,
				MONDAY - 60_000
			)
		];
		const v = buildToday({ ...input, events });
		expect(v.state.kind).toBe('interrupted');
		if (v.state.kind === 'interrupted') {
			expect(v.state.label).toBe('Reprendre la séance');
			expect(v.state.sub).toMatch(/^.+ · série 1\/\d+$/);
		}
	});

	it('shows no card for a free session without a single set', () => {
		const { input } = setup();
		const plan = { ...buildToday(input).plan, name: 'Séance libre', blocks: [] };
		const events = [
			...input.events,
			stamp(
				{ type: 'SessionStarted', payload: { sessionId: 'free1', plan, readiness: null } },
				1,
				MONDAY - 60_000
			)
		];
		const v = buildToday({ ...input, events });
		// nothing done yet: no card to get stuck on
		expect(v.state.kind).not.toBe('interrupted');
	});

	it('marks the days with an ended session this week', () => {
		const { input } = setup();
		const plan = buildToday(input).plan;
		const events = [
			...input.events,
			stamp(
				{ type: 'SessionStarted', payload: { sessionId: 's1', plan, readiness: null } },
				1,
				MONDAY - 3_600_000
			),
			stamp(
				{
					type: 'SetLogged',
					payload: {
						sessionId: 's1',
						blockId: plan.blocks[0].blockId,
						exerciseId: plan.blocks[0].exerciseId,
						setIndex: 0,
						channel: 'tap',
						voiceFilled: [],
						result: {
							mode: 'load_reps',
							load: plan.blocks[0].sets[0].load,
							reps: 10,
							holdS: null,
							rir: 2,
							tempo: plan.blocks[0].sets[0].tempo,
							side: 'both'
						}
					}
				},
				3,
				MONDAY - 2_000_000
			),
			stamp(
				{ type: 'SessionEnded', payload: { sessionId: 's1', feeling: 'ok' } },
				2,
				MONDAY - 1_800_000
			)
		];
		const week = weekCells(events, MONDAY, [0, 2, 4]);
		expect(week).toHaveLength(7);
		expect(week[0]).toMatchObject({ letter: 'L', done: true, today: true, planned: true });
		expect(week[1]).toMatchObject({ done: false, today: false, planned: false });
		expect(buildToday({ ...input, events }).weekDone).toBe(1);
	});

	it('gives a recovery sentence', () => {
		expect(buildToday(setup().input).recovery.sentence.length).toBeGreaterThan(0);
	});
});

describe('Préparer: another session and swipe swaps', () => {
	const ids = (p: SessionPlan) => p.blocks.map((b) => b.exerciseId);

	it('« Proposer une autre séance » steers away from what was proposed', () => {
		const { input } = setup();
		const first = buildToday(input).plan;
		const second = buildToday({ ...input, edits: { avoid: ids(first) } }).plan;
		const changed = ids(second).filter((id) => !ids(first).includes(id));
		expect(changed.length).toBeGreaterThanOrEqual(Math.ceil(first.blocks.length / 2));
		const third = buildToday({ ...input, edits: { avoid: [...ids(first), ...ids(second)] } }).plan;
		expect(ids(third)).not.toEqual(ids(second));
	});

	it('a swipe replaces one block by the next alternative, others untouched', () => {
		const { input } = setup();
		const plan = buildToday(input).plan;
		const target = plan.blocks[1];
		const once = buildToday({ ...input, edits: { replaced: { [target.blockId]: 1 } } });
		const b1 = once.plan.blocks.find((b) => b.blockId === target.blockId)!;
		expect(b1.exerciseId).not.toBe(target.exerciseId);
		expect(b1.sets).toHaveLength(target.sets.length);
		expect(
			once.plan.blocks.filter((b) => b.blockId !== target.blockId).map((b) => b.exerciseId)
		).toEqual(plan.blocks.filter((b) => b.blockId !== target.blockId).map((b) => b.exerciseId));
		// no duplicate exercise in the session
		expect(new Set(ids(once.plan)).size).toBe(once.plan.blocks.length);
		const row = once.rows.find((r) => r.blockId === target.blockId)!;
		expect(row.exerciseId).toBe(b1.exerciseId);
		const twice = buildToday({ ...input, edits: { replaced: { [target.blockId]: 2 } } }).plan;
		const b2 = twice.blocks.find((b) => b.blockId === target.blockId)!;
		expect(b2.exerciseId).not.toBe(b1.exerciseId);
	});
});

describe('Préparer (S03) edits', () => {
	it('removes and reorders blocks, scaling the duration', () => {
		const plan = buildToday(setup().input).plan;
		expect(plan.blocks.length).toBeGreaterThan(2);
		const [a, b] = plan.blocks;
		const removed = applyEdits(plan, { removed: [a.blockId] });
		expect(removed.plan.blocks.map((x) => x.blockId)).not.toContain(a.blockId);
		expect(removed.plan.estimatedMin).toBeLessThan(plan.estimatedMin);
		expect(removed.ordered).toHaveLength(plan.blocks.length);
		const swapped = applyEdits(plan, { order: [b.blockId, a.blockId] });
		expect(swapped.plan.blocks[0].blockId).toBe(b.blockId);
		expect(swapped.plan.blocks[1].blockId).toBe(a.blockId);
	});

	it('unpairs a superset whose partner is removed', () => {
		const plan = buildToday(setup().input).plan;
		const [a, b] = plan.blocks;
		const paired: SessionPlan = {
			...plan,
			blocks: [
				{ ...a, supersetWith: b.blockId },
				{ ...b, supersetWith: a.blockId },
				...plan.blocks.slice(2)
			]
		};
		const out = applyEdits(paired, { removed: [b.blockId] });
		expect(out.plan.blocks[0].supersetWith).toBeNull();
	});

	it('splits checks into ok and caution', () => {
		expect(parseChecks(['✓ Jambes récupérées', '! Dos sollicité'])).toEqual([
			{ kind: 'ok', text: 'Jambes récupérées' },
			{ kind: 'caution', text: 'Dos sollicité' }
		]);
	});
});

describe('deload check of the plan', () => {
	const DAY_MS = 86_400_000;
	const overdue = (deloads: 'proposed' | 'never') => {
		const { input } = setup();
		const events = [
			...input.events,
			...journal(MONDAY - 60 * DAY_MS)
				.planned('old', 1)
				.end('old').events
		];
		return buildToday({
			...input,
			events,
			settings: { ...DEFAULT_SETTINGS, coach: { ...DEFAULT_SETTINGS.coach, deloads } }
		});
	};
	const about = (v: TodayView) => v.checks.filter((c) => c.text.includes('Allègement'));

	it('sends to Aujourd’hui, where the card to confirm it is', () => {
		const v = overdue('proposed');
		expect(v.deloadProposal).not.toBeNull();
		expect(about(v).map((c) => c.text)).toEqual([
			'Allègement proposé : à confirmer sur Aujourd’hui'
		]);
	});

	it('says nothing when deloads are never proposed', () => {
		const v = overdue('never');
		expect(v.deloadProposal).toBeNull();
		expect(about(v)).toEqual([]);
	});
});

describe('formatting', () => {
	it('labels dates and readiness days', () => {
		expect(dateLabel(MONDAY)).toBe('Lun. 14 déc.');
		expect(readyWhen(MONDAY, MONDAY + 86_400_000)).toBe('demain');
		expect(readyWhen(MONDAY, MONDAY + 3 * 86_400_000)).toBe('jeudi');
	});

	it('writes the scheme with the coach tempo', () => {
		const plan = buildToday(setup().input).plan;
		const b = plan.blocks[0];
		const s = blockScheme({
			...b,
			sets: b.sets.map((x) => ({ ...x, tempo: { eccentricS: 3, pauseS: 0 } }))
		});
		expect(s).toMatch(/^\d+\u00a0séries? · .+ · descente 3\u00a0s$/);
	});

	it('shows the load of a loaded hold in the row value', () => {
		const { input } = setup();
		const b = buildToday(input).plan.blocks[0];
		const load = { kind: 'implement', kg: 14, count: 2 } as const;
		const sets = b.sets.map((x) => ({ ...x, mode: 'isometric' as const, load, holdS: 30 }));
		expect(blockValue({ ...b, sets }, input.equipment)).toBe('2\u00a0×\u00a014\u00a0kg');
	});
});

describe('Aujourd’hui : changement principal et fatigue (V3)', () => {
	const ex = (name: string, o: Partial<ChangeInput> = {}): ChangeInput => ({
		name,
		prevKg: null,
		nextKg: null,
		prevReps: null,
		nextReps: null,
		...o
	});

	it('picks the largest relative load increase', () => {
		const c = mainChange([
			ex('Squat gobelet', { prevKg: 16, nextKg: 18 }),
			ex('Rowing', { prevKg: 10, nextKg: 12 }),
			ex('Pompes', { prevReps: 10, nextReps: 15 })
		]);
		expect(c?.kind).toBe('load');
		expect(c?.exerciseName).toBe('Rowing');
		expect(c?.text).toBe('Plus lourd : Rowing, +2 kg');
		expect(c?.badge).toBe('+2\u00a0kg');
		expect(c?.text).toBe(`${c?.lead}, ${c?.badge}`);
	});

	it('falls back to reps, then to nothing', () => {
		const r = mainChange([ex('Pompes', { prevReps: 10, nextReps: 11 })]);
		expect(r?.text).toBe('Plus de reps\u00a0: Pompes, +1\u00a0rep');
		// beside the badge, the delta is not said twice
		expect(r?.lead).toBe('Pompes');
		expect(
			mainChange([ex('Pompes', { prevKg: 10, nextKg: 8, prevReps: 10, nextReps: 10 })])
		).toBeNull();
		expect(mainChange([ex('Nouveau', { nextKg: 10, nextReps: 8 })])).toBeNull();
		expect(mainChange([])).toBeNull();
	});

	it('names the tired group only at level 2', () => {
		const lv = (o: Partial<Record<Muscle, 0 | 1 | 2>>) =>
			({
				chest: 0,
				back: 0,
				shoulders: 0,
				biceps: 0,
				triceps: 0,
				quads: 0,
				glutes_hams: 0,
				core: 0,
				...o
			}) as Record<Muscle, 0 | 1 | 2>;
		const fat = Object.fromEntries(MUSCLES.map((m) => [m, 1])) as Record<Muscle, number>;
		expect(tiredLine(lv({}), fat)).toBeNull();
		expect(tiredLine(lv({ quads: 1 }), fat)).toBeNull();
		expect(tiredLine(lv({ quads: 2 }), fat)).toBe('Jambes encore fatiguées');
		expect(tiredLine(lv({ chest: 2 }), fat)).toBe('Haut du corps encore fatigué');
	});

	it('exposes the change and tired line on the view', () => {
		const v = buildToday(setup().input);
		expect(v.change).toBeNull(); // no history yet
		expect(v.tiredLine).toBeNull();
	});
});
