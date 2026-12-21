import { describe, expect, it } from 'vitest';
import { EXERCISES, exerciseById } from '$lib/catalog';
import { coachEngine } from '$lib/coach';
import { TRANSITION_S } from '$lib/coach/decisions/plan';
import { TRANSITION_REST_BONUS_S } from '$lib/session/controller.svelte';
import type { CoachContext, HelioEvent } from '$lib/domain';
import type { WeekDay } from '$lib/domain/ext-l11';
import { DEFAULT_SETTINGS } from '$lib/domain';
import type { Goal } from '$lib/domain';
import { defaultAnswers, draftToEquipment, onboardingEvents, toProfile } from '$lib/settings';

const NOW = 1_800_000_000_000;

function ctxFor(days: WeekDay[], goal: Goal = 'fitness'): { ctx: CoachContext; minutes: number } {
	const a = defaultAnswers();
	a.goal = goal;
	a.days = days;
	a.equipment.dumbbells.on = true;
	a.equipment.bench.on = true;
	a.equipment.pullupBar = true;
	const events = onboardingEvents(a).map(
		(e, i) => ({ ...e, id: `e${i}`, at: 1000 + i, v: 1 }) as HelioEvent
	);
	return {
		ctx: {
			now: NOW,
			events,
			catalog: EXERCISES,
			equipment: draftToEquipment(a.equipment),
			settings: DEFAULT_SETTINGS
		},
		minutes: toProfile(a).sessionMinutes
	};
}

const ids = (p: { blocks: { exerciseId: string }[] }) => p.blocks.map((b) => b.exerciseId);
const primaries = (p: { blocks: { exerciseId: string }[] }) =>
	p.blocks.flatMap((b) => exerciseById(b.exerciseId)?.primary ?? []);

describe('week split', () => {
	it('3 days a week: two different full-body sessions, A then B', () => {
		const { ctx, minutes } = ctxFor([0, 2, 4]);
		const week = coachEngine.planWeek(ctx, { availableMin: minutes, count: 3 });
		expect(week.map((p) => p.name)).toEqual(['Corps entier A', 'Corps entier B', 'Corps entier A']);
		expect(ids(week[0])).not.toEqual(ids(week[1]));
		for (const p of week) expect(p.blocks.length).toBeGreaterThan(0);
	});

	it('4 days a week: upper and lower, each with its own muscles', () => {
		const { ctx, minutes } = ctxFor([0, 1, 3, 4]);
		const week = coachEngine.planWeek(ctx, { availableMin: minutes, count: 4 });
		expect(week.map((p) => p.name)).toEqual([
			'Haut du corps',
			'Bas du corps',
			'Haut du corps',
			'Bas du corps'
		]);
		const upper = primaries(week[0]);
		const lower = primaries(week[1]);
		expect(upper.some((m) => m === 'quads' || m === 'glutes_hams')).toBe(false);
		expect(lower.some((m) => m === 'chest' || m === 'back' || m === 'biceps')).toBe(false);
		expect(upper.length).toBeGreaterThan(0);
		expect(lower.length).toBeGreaterThan(0);
	});

	it('hypertrophy keeps isolation exercises in the session', () => {
		const { ctx } = ctxFor([0, 2, 4], 'hypertrophy');
		const plan = coachEngine.planSession(ctx, { availableMin: 45, readiness: null });
		const iso = plan.blocks.filter((b) => exerciseById(b.exerciseId)?.pattern === 'isolation');
		expect(iso.length).toBeGreaterThanOrEqual(1);
	});

	it('the next session follows the last one done (by its name)', () => {
		const { ctx, minutes } = ctxFor([0, 2, 4]);
		const first = coachEngine.planSession(ctx, { availableMin: minutes, readiness: null });
		const started = {
			id: 'started',
			at: NOW - 3_600_000,
			v: 1,
			type: 'SessionStarted',
			payload: { sessionId: first.sessionId, plan: first, readiness: null }
		} as unknown as HelioEvent;
		const next = coachEngine.planSession(
			{ ...ctx, events: [...ctx.events, started] },
			{ availableMin: minutes, readiness: null }
		);
		expect(first.name).toBe('Corps entier A');
		expect(next.name).toBe('Corps entier B');
	});

	it('the estimate counts the same transition rest as the live session', () => {
		expect(TRANSITION_S).toBe(TRANSITION_REST_BONUS_S);
	});
});
