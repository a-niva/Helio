import { describe, expect, it } from 'vitest';
import type { HelioEvent, Readiness, SessionPlan } from '$lib/domain';
import { DEFAULT_SETTINGS } from '$lib/domain';
import { defaultAnswers, draftToEquipment, onboardingEvents, toProfile } from '$lib/settings';
import { buildToday, startEvents, type TodayInput, type TodayView } from '$lib/today';

const DAY = 86_400_000;
// Monday 14 Dec 2026, 18:00 local time.
const MONDAY = new Date(2026, 11, 14, 18, 0).getTime();
// Two hours later in the day, so that a full 10 days have passed since Friday’s last set.
const RETURN = MONDAY + 14 * DAY + 7_200_000;

function base() {
	const a = defaultAnswers();
	a.equipment.dumbbells.on = true;
	a.equipment.bench.on = true;
	a.equipment.pullupBar = true;
	const events = onboardingEvents(a).map(
		(e, i) => ({ ...e, id: `e${i}`, at: MONDAY - 100_000 + i, v: 1 }) as HelioEvent
	);
	const input: TodayInput = {
		now: MONDAY,
		events,
		equipment: draftToEquipment(a.equipment),
		settings: DEFAULT_SETTINGS,
		profile: { ...toProfile(a), sessionMinutes: 45 },
		readiness: null
	};
	return input;
}

/** Events of a session done exactly as planned. */
function done(view: TodayView, at: number): HelioEvent[] {
	const { plan } = view;
	let n = 0;
	const stamp = (e: object, t: number) =>
		({ ...e, id: `${plan.sessionId}-${n++}`, at: t, v: 1 }) as HelioEvent;
	const out = startEvents(view).map((e) => stamp(e, at));
	out.push(
		stamp(
			{ type: 'SessionStarted', payload: { sessionId: plan.sessionId, plan, readiness: null } },
			at
		)
	);
	let t = at;
	for (const b of plan.blocks)
		for (const s of b.sets)
			out.push(
				stamp(
					{
						type: 'SetLogged',
						payload: {
							sessionId: plan.sessionId,
							blockId: b.blockId,
							exerciseId: b.exerciseId,
							setIndex: s.index,
							channel: 'tap',
							voiceFilled: [],
							result: {
								mode: s.mode,
								load: s.load,
								reps: s.plannedReps,
								holdS: s.holdS,
								rir: 2,
								tempo: s.tempo,
								side: 'both'
							}
						}
					},
					(t += 90_000)
				)
			);
	out.push(
		stamp({ type: 'SessionEnded', payload: { sessionId: plan.sessionId, feeling: 'ok' } }, t)
	);
	return out;
}

function trained(): TodayInput {
	const input = base();
	let events = input.events;
	for (const d of [0, 2, 4]) {
		const now = MONDAY + d * DAY;
		events = [...events, ...done(buildToday({ ...input, now, events }), now)];
	}
	return { ...input, now: RETURN, events };
}

const counts = (p: SessionPlan) => p.blocks.map((b) => b.sets.length);
const plan = (availableMin: number, readiness: Readiness | null = null) =>
	buildToday({ ...trained(), availableMin, readiness }).plan;

describe('return session after 10 days', () => {
	it('keeps few exercises of at least two sets at 45 min', () => {
		const p = plan(45);
		expect(Math.min(...counts(p))).toBeGreaterThanOrEqual(2);
		expect(p.blocks.length).toBeLessThanOrEqual(6);
		expect(p.estimatedMin).toBeLessThanOrEqual(48);
		expect(p.checks.join(' ')).toContain('reprise');
	});

	it.each([20, 30, 60])('has no single-set exercise at %i min', (min) => {
		const p = plan(min);
		expect(p.blocks.length).toBeGreaterThan(0);
		expect(Math.min(...counts(p))).toBeGreaterThanOrEqual(2);
		expect(p.estimatedMin).toBeLessThanOrEqual(min + 3);
	});

	it('still lightens a tired return, without single sets', () => {
		expect(Math.min(...counts(plan(45, 'tired')))).toBeGreaterThanOrEqual(2);
		expect(plan(45, 'tired').blocks.length).toBeLessThanOrEqual(6);
		const total = (p: SessionPlan) => counts(p).reduce((a, b) => a + b, 0);
		expect(total(plan(45, 'tired'))).toBeLessThan(total(plan(45)));
	});
});

describe('no single-set exercise outside a return', () => {
	const weekTwo = () => ({ ...trained(), now: MONDAY + 7 * DAY });

	it.each([
		['first session, tired', base, 'tired' as const],
		['second week', weekTwo, null],
		['second week, tired', weekTwo, 'tired' as const]
	])('%s', (_, input, readiness) => {
		const p = buildToday({ ...input(), availableMin: 45, readiness }).plan;
		expect(Math.min(...counts(p))).toBeGreaterThanOrEqual(2);
		expect(p.estimatedMin).toBeLessThanOrEqual(48);
	});
});

describe('weekly volume almost used up', () => {
	it('still plans something when only single sets are left', () => {
		let events = base().events;
		const today = (d: number) =>
			buildToday({ ...base(), now: MONDAY + d * DAY, events, trainAnyway: true });
		// Every day for two and a half weeks, far beyond the three sessions of the profile.
		for (let d = 0; d < 18; d++) {
			const view = today(d);
			if (view.plan.blocks.length) events = [...events, ...done(view, MONDAY + d * DAY)];
		}
		// Late in the week, only single sets of weekly room remain.
		expect(today(18).plan.blocks.length).toBeGreaterThan(0);
	});
});
