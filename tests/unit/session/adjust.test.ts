import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_EQUIPMENT, EXERCISES } from '$lib/catalog';
import { coachEngine } from '$lib/coach';
import { createJournal, currentSettings, HelioDB, type Journal } from '$lib/db';
import type { PlannedSet, SessionPlan, SetAdjustment, Suggestion } from '$lib/domain';
import { applyAdjustments, type AdjustFn } from '$lib/session/adjust';
import { buildDemoPlan } from '$lib/session/demo-plan';
import { createSessionController, type SessionController } from '$lib/session/controller.svelte';

const sug = (field: Suggestion['field'], value: unknown): Suggestion => ({
	id: `sg-${field}`,
	exerciseId: 'x',
	sessionId: 's',
	field,
	value,
	previous: null,
	reasonKey: 'adjust.test',
	reason: '',
	data: [],
	confidence: 3,
	rung: null,
	engineVersion: 't'
});

const base: PlannedSet = {
	index: 1,
	mode: 'load_reps',
	load: { kind: 'implement', kg: 20, count: 1 },
	repsMin: 8,
	repsMax: 12,
	plannedReps: 10,
	holdS: null,
	tempo: { eccentricS: 0, pauseS: 0 },
	rirTarget: 2,
	source: 'coach',
	suggestionId: 'sg-plan'
};

describe('applyAdjustments', () => {
	const adj = (field: Suggestion['field'], value: unknown, setIndex = 1): SetAdjustment => ({
		blockId: 'b0',
		setIndex,
		suggestion: sug(field, value)
	});

	it('overlays load, reps, hold and tempo of the matching set', () => {
		const out = applyAdjustments(
			base,
			[
				adj('load', { kind: 'implement', kg: 18, count: 1 }),
				adj('reps', 11),
				adj('tempo', { eccentricS: 3, pauseS: 0 })
			],
			'b0',
			1
		);
		expect(out.load).toEqual({ kind: 'implement', kg: 18, count: 1 });
		expect(out.plannedReps).toBe(11);
		expect(out.tempo.eccentricS).toBe(3);
		expect(out.suggestionId).toBe('sg-tempo');
		expect(out.source).toBe('coach');
	});

	it('ignores other sets, the bonus set and blocks not planned by the coach', () => {
		expect(applyAdjustments(base, [adj('reps', 11, 2)], 'b0', 1)).toBe(base);
		expect(applyAdjustments(base, [adj('sets', 5)], 'b0', 1)).toBe(base);
		const demo = { ...base, suggestionId: null, source: 'last_time' as const };
		expect(applyAdjustments(demo, [adj('reps', 11)], 'b0', 1)).toBe(demo);
	});
});

describe('controller with in-session adjustments', () => {
	let n = 0;
	const t = 1_000_000;
	let database: HelioDB;
	let journal: Journal;
	const ctrls: SessionController[] = [];

	beforeEach(async () => {
		database = new HelioDB(`adjust-${n++}`);
		await database.open();
		journal = createJournal(database, { now: () => t });
	});
	afterEach(() => {
		for (const c of ctrls.splice(0)) c.detach();
	});

	/** A coach-planned version of the demo plan (suggestion on every set). */
	function coachPlan(): SessionPlan {
		const plan = buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: true });
		return {
			...plan,
			blocks: plan.blocks.map((b) => ({
				...b,
				sets: b.sets.map((s) => ({ ...s, source: 'coach', suggestionId: `sg-${b.blockId}` }))
			}))
		};
	}

	it('prefills the next set of the block with the corrected reps', async () => {
		const adjust: AdjustFn = (_e, _s, setEventId) => [
			{
				blockId: plan.blocks[0].blockId,
				setIndex: 1,
				suggestion: { ...sug('reps', 7), id: setEventId }
			}
		];
		const plan = coachPlan();
		const c = createSessionController({ journal, now: () => t, tickMs: 1e9, adjust });
		ctrls.push(c);
		await c.attach();
		await c.startSession(plan);
		expect(c.current?.planned.plannedReps).toBe(plan.blocks[0].sets[0].plannedReps);
		await c.validate();
		expect(c.current?.setIndex).toBe(1);
		expect(c.current?.planned.plannedReps).toBe(7);
		expect(c.draft.reps).toBe(7);
	});

	it('runs the real coach without changing a demo session', async () => {
		const adjust: AdjustFn = (events, sessionId, setEventId) =>
			coachEngine.adjustAfterSet(
				{
					now: t,
					events,
					catalog: EXERCISES,
					equipment: EXAMPLE_EQUIPMENT,
					settings: currentSettings(events)
				},
				sessionId,
				setEventId
			);
		const plan = buildDemoPlan(EXERCISES, EXAMPLE_EQUIPMENT, t, { compact: true });
		const c = createSessionController({ journal, now: () => t, tickMs: 1e9, adjust });
		ctrls.push(c);
		await c.attach();
		await c.startSession(plan);
		await c.validate({ reps: 25 });
		expect(c.current?.planned).toEqual(plan.blocks[0].sets[1]);
	});
});
