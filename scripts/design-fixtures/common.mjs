/* eslint-disable @typescript-eslint/no-unused-vars, no-useless-assignment -- dev tooling */
/**
 * Shared builders for the fictitious Helio journals used by the design capture bench.
 * Every dataset is a function `(now) => RawEvent[]` returning raw journal rows
 * ({ id, at, v: 1, type, payload }) ready to be added to the Dexie `events` store.
 * All data is invented. Shapes follow src/lib/domain/events.ts and tests/e2e/helpers-l12.ts.
 */
export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export function createBuilder(prefix) {
	let n = 0;
	const ev = (type, at, payload) => ({
		id: `${prefix}-${++n}`,
		at: Math.round(at),
		v: 1,
		type,
		payload
	});
	return { ev, nextId: () => `${prefix}-${n + 1}` };
}

export const REST = { eccentricS: 0, pauseS: 0 };

export const PROFILE = {
	goal: 'hypertrophy',
	experience: 'intermediate',
	sessionsPerWeek: 3,
	sessionMinutes: 45,
	bodyKg: null
};

export const EQUIPMENT = {
	items: [
		{ kind: 'dumbbell_adjustable', minKg: 2, maxKg: 24, stepKg: 2, count: 2 },
		{ kind: 'pullup_bar' },
		{ kind: 'bench', incline: false },
		{
			kind: 'bands',
			levels: [
				{ id: 'yellow', label: 'jaune', approxKg: 5 },
				{ id: 'red', label: 'rouge', approxKg: 10 },
				{ id: 'black', label: 'noir', approxKg: 20 }
			]
		},
		{ kind: 'mat' }
	]
};

export function baseEvents(b, now, daysAgo) {
	return [
		b.ev('ProfileSet', now - daysAgo * DAY, { profile: PROFILE }),
		b.ev('EquipmentChanged', now - daysAgo * DAY + 1000, { equipment: EQUIPMENT })
	];
}

/** Local midnight of the day `now` falls in. */
export function startOfDay(now) {
	const d = new Date(now);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}

/** Monday 00:00 local of the week containing `now`. */
export function weekStart(now) {
	const d = new Date(startOfDay(now));
	const dow = (d.getDay() + 6) % 7;
	return d.getTime() - dow * DAY;
}

// Exercise templates: how each catalog exercise is performed.
// kind: 'pair' | 'single' | 'bw' | 'iso' (+ uni flag)
export const EX = {
	'goblet-squat': { kind: 'single', rest: 90, start: 12 },
	'dumbbell-bench-press': { kind: 'pair', rest: 90, start: 10 },
	'one-arm-dumbbell-row': { kind: 'single', uni: true, rest: 75, start: 12 },
	plank: { kind: 'iso', rest: 60, start: 30 },
	'push-up': { kind: 'bw', rest: 75, start: 8 },
	'romanian-deadlift': { kind: 'pair', rest: 90, start: 10 },
	'dumbbell-shoulder-press': { kind: 'pair', rest: 90, start: 8 },
	'pull-up': { kind: 'bw', rest: 90, start: 3 },
	'lateral-raise': { kind: 'pair', rest: 60, start: 10 },
	'dumbbell-curl': { kind: 'pair', rest: 60, start: 8 },
	'incline-push-up': { kind: 'bw', rest: 75, start: 10 }
};

function resultFor(exerciseId, value, side = 'both') {
	const t = EX[exerciseId];
	if (t.kind === 'iso')
		return {
			mode: 'isometric',
			load: { kind: 'none' },
			reps: null,
			holdS: value,
			rir: null,
			tempo: REST,
			side
		};
	if (t.kind === 'bw')
		return {
			mode: 'bodyweight_reps',
			load: { kind: 'none' },
			reps: value.reps,
			holdS: null,
			rir: 2,
			tempo: REST,
			side
		};
	return {
		mode: 'load_reps',
		load: { kind: 'implement', kg: value.kg, count: t.kind === 'pair' ? 2 : 1 },
		reps: value.reps,
		holdS: null,
		rir: 2,
		tempo: REST,
		side
	};
}

function plannedFor(exerciseId, index, value) {
	const t = EX[exerciseId];
	const r = resultFor(exerciseId, value);
	return {
		index,
		mode: r.mode,
		load: r.load,
		repsMin: t.kind === 'iso' ? null : 8,
		repsMax: t.kind === 'iso' ? null : 12,
		plannedReps: t.kind === 'iso' ? null : r.reps,
		holdS: t.kind === 'iso' ? value : null,
		tempo: REST,
		rirTarget: 2,
		source: 'coach',
		suggestionId: null
	};
}

/**
 * One finished session.
 * blocks: [{ exerciseId, sets: [value, ...], swappedFrom?: id }] where value is
 * seconds (iso), {reps} (bw) or {kg, reps} (loaded).
 */
export function session(b, id, at, name, blocks, opts = {}) {
	const out = [];
	const plan = {
		sessionId: id,
		name,
		blocks: blocks.map((bl, i) => ({
			blockId: `b${i + 1}`,
			exerciseId: bl.swappedFrom ?? bl.exerciseId,
			sets: bl.sets.map((v, k) => plannedFor(bl.swappedFrom ?? bl.exerciseId, k, v)),
			restS: EX[bl.exerciseId].rest,
			supersetWith: null,
			rung: 'load'
		})),
		estimatedMin: 40,
		checks: []
	};
	out.push(b.ev('SessionStarted', at, { sessionId: id, readiness: null, plan }));
	let t = at + 60_000;
	blocks.forEach((bl, i) => {
		const blockId = `b${i + 1}`;
		if (bl.swappedFrom)
			out.push(
				b.ev('ExerciseSwapped', t, {
					sessionId: id,
					blockId,
					fromId: bl.swappedFrom,
					toId: bl.exerciseId,
					reason: 'not_today'
				})
			);
		bl.sets.forEach((v, k) => {
			const sides = EX[bl.exerciseId].uni ? ['left', 'right'] : ['both'];
			for (const side of sides) {
				t += 45_000;
				const setEv = b.ev('SetLogged', t, {
					sessionId: id,
					blockId,
					exerciseId: bl.exerciseId,
					setIndex: k,
					result: resultFor(bl.exerciseId, v, side),
					channel: 'tap',
					voiceFilled: []
				});
				out.push(setEv);
				t += 5_000;
				out.push(
					b.ev('RestEnded', t + 70_000, {
						sessionId: id,
						afterSetEventId: setEv.id,
						plannedS: EX[bl.exerciseId].rest,
						actualS: 70,
						skipped: false
					})
				);
				t += 70_000;
			}
		});
	});
	out.push(b.ev('SessionEnded', t + 30_000, { sessionId: id, feeling: opts.feeling ?? 'ok' }));
	return out;
}

export function suggestion(id, exerciseId, field, value, previous, reason) {
	return {
		id,
		exerciseId,
		sessionId: null,
		field,
		value,
		previous,
		reasonKey: `${field}.up`,
		reason,
		data: [
			{ label: 'il y a 3 j', value: '16 kg × 12 · 12 · 11', note: 'rés. 2' },
			{ label: 'il y a 6 j', value: '16 kg × 11 · 11 · 10', note: 'rés. 2' }
		],
		confidence: 4,
		rung: field === 'load' ? 'load' : 'reps',
		engineVersion: 'fixture'
	};
}

export function suggestions(b, now, items) {
	const out = [];
	items.forEach((it, i) => {
		const at = now - (items.length - i) * DAY - 2 * HOUR;
		out.push(
			b.ev('SuggestionShown', at, {
				suggestion: suggestion(
					`${b.nextId()}-sg`,
					it.exerciseId,
					it.field ?? 'load',
					it.value,
					it.previous,
					it.reason
				)
			})
		);
		const shown = out[out.length - 1].payload.suggestion.id;
		out.push(
			b.ev('SuggestionResolved', at + 1000, {
				suggestionId: shown,
				outcome: it.outcome,
				finalValue: it.outcome === 'modified' ? it.value : null
			})
		);
	});
	return out;
}

/** Session day offsets (days before today, most recent first): `perWeek` sessions every week. */
export function dayOffsets(count, perWeek, firstOffset) {
	const step = 7 / perWeek;
	return Array.from({ length: count }, (_, i) => Math.floor(firstOffset + i * step));
}

/** Sessions A/B alternating with progressive overload; `weeks` governs the ramp. */
export function trainingBlock(
	b,
	now,
	offsets,
	{ weeks, name = ['Full body A', 'Full body B', 'Full body C'] } = {}
) {
	const out = [];
	const A = ['goblet-squat', 'dumbbell-bench-press', 'one-arm-dumbbell-row', 'plank', 'push-up'];
	const Bx = [
		'romanian-deadlift',
		'dumbbell-shoulder-press',
		'pull-up',
		'lateral-raise',
		'plank',
		'dumbbell-curl'
	];
	const total = offsets.length;
	offsets
		.map((o, i) => ({ o, i }))
		.reverse() // oldest first
		.forEach(({ o, i }, k) => {
			const progress = total > 1 ? k / (total - 1) : 1;
			const ids = k % 2 === 0 ? A : Bx;
			const at = startOfDay(now) - o * DAY + 18 * HOUR + (k % 3) * 600_000;
			const blocks = ids.map((exerciseId) => {
				const t = EX[exerciseId];
				let sets;
				if (t.kind === 'iso') {
					const s = Math.round(t.start + progress * 30);
					sets = [s, s - 3, s - 5];
				} else if (t.kind === 'bw') {
					const r = Math.round(
						t.start +
							progress * (exerciseId === 'pull-up' ? 5 : exerciseId === 'lateral-raise' ? 4 : 8)
					);
					sets = [{ reps: r }, { reps: r - 1 }, { reps: r - 2 }];
				} else {
					const kg = Math.min(
						24,
						2 * Math.round((6 + progress * 12) / 2) + (t.kind === 'pair' ? 0 : 4)
					);
					const reps = t.start + (k % 3);
					sets = [
						{ kg, reps },
						{ kg, reps: reps - 1 },
						{ kg, reps: reps - 2 }
					];
				}
				return { exerciseId, sets };
			});
			out.push(
				...session(b, `${b.nextId()}-s`, at, name[k % 2], blocks, {
					feeling: k % 5 === 4 ? 'hard' : 'ok'
				})
			);
		});
	return out;
}

/** The journal is read in insertion order (seq): keep it chronological. Stable sort. */
export function chronological(events) {
	return events
		.map((e, i) => [e, i])
		.sort((a, b) => a[0].at - b[0].at || a[1] - b[1])
		.map(([e]) => e);
}
